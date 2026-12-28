import { readProjectJobs, writeServices } from '@udon/config';
import type { Service } from '@udon/config';
import { hasLogin, needsSignIn, signInService, signOutService } from '@udon/session';
import type { ConnectedService, Dialog, ServiceBackend } from '@udon/tui';
import { findProject } from '@udon/workspace';
import { parseArgsStringToArgv as splitCommand } from 'string-argv';
import { z } from 'zod';

import { openBrowser } from './browser.ts';
import { changeServices, readServices } from './own-services.ts';
import list from './service-list.json' with { type: 'json' };

const LIST = z
  .array(
    z.object({
      about: z.string(),
      help: z.string().optional(),
      name: z.string(),
      places: z.array(z.object({ label: z.string(), url: z.string() })),
    }),
  )
  .parse(list);
const HEADER = 'Authorization';
const VARIABLE = /^[A-Za-z_]\w*$/u;

/** The services of the developer, and all that they can connect. */
export function createServiceBackend(home: string, repo: string): ServiceBackend {
  return {
    addService: async (dialog) => {
      const name = await dialog.ask({ message: 'A name for it', placeholder: 'for example tasks' });
      const place = await dialog.ask({
        message: 'Its address, or the command that starts it on this computer',
        placeholder: 'https://… or npx some-server',
      });
      if (/^https?:\/\//u.test(place.trim())) {
        await connect(home, { name: name.trim(), url: place.trim() }, dialog);
        return;
      }
      const [command = '', ...args] = splitCommand(place);
      await changeServices(home, { [name.trim()]: { command, ...(args.length > 0 && { args }) } });
    },
    changeService: async (id, order, dialog) => {
      const all = [...(await readTeam(repo)), ...(await readServices(home))];
      const place = all.findLast(({ name }) => name === id)?.place;
      const url = place !== undefined && 'url' in place ? place.url : undefined;
      if (url !== undefined && order === 'sign in') {
        await signIn(home, { name: id, url }, { dialog, stopped: new AbortController() });
      } else if (url !== undefined) {
        await signOutService(home, id, url);
      }
      if (order === 'remove') {
        await changeServices(home, { [id]: undefined });
      }
    },
    connectService: async (id, dialog) => {
      const known = LIST[Number(id)];
      if (known !== undefined) {
        const url = await chooseAddress(known, dialog);
        await connect(home, { name: toName(known.name), url }, dialog);
      }
    },
    listServices: async () => {
      const own = await readServices(home);
      const names = new Set(own.map(({ name }) => name));
      const team = await readTeam(repo);
      const connected = [
        ...own.map(async (service) => describe(home, service, true)),
        ...team
          .filter(({ name }) => !names.has(name))
          .map(async (service) => describe(home, service, false)),
      ];
      return {
        connected: await Promise.all(connected),
        known: LIST.map(({ about, name }, index) => ({ about, id: String(index), name })),
      };
    },
  };
}

interface Address {
  readonly name: string;
  readonly url: string;
}

async function chooseAddress(
  { help, places }: (typeof LIST)[number],
  dialog: Dialog,
): Promise<string> {
  const [first, ...others] = places;
  if (first === undefined) {
    if (help !== undefined) {
      dialog.tell(`Each company has an address of its own. This page says where it is:\n\n${help}`);
    }
    const address = await dialog.ask({ message: 'Your address', placeholder: 'https://…' });
    return address.trim();
  }
  return others.length === 0
    ? first.url
    : dialog.ask({
        choices: places.map(({ label, url }) => ({ id: url, label })),
        message: 'Which one is yours?',
      });
}

/** The service comes into the file only when it works. */
async function connect(home: string, { name, url }: Address, dialog: Dialog): Promise<void> {
  // A name or an address that does not fit must not open the browser first.
  writeServices('', { [name]: url });
  dialog.tell('Asks the service…');
  if (!(await needsSignIn(url))) {
    await changeServices(home, { [name]: url });
    return;
  }
  const stopped = new AbortController();
  try {
    await signIn(home, { name, url }, { dialog, stopped });
    await changeServices(home, { [name]: url });
  } catch (error) {
    if (stopped.signal.aborted) {
      throw error;
    }
    const reason = error instanceof Error ? error.message : String(error);
    await changeServices(home, { [name]: { headers: await askToken(reason, dialog), url } });
  }
}

/** Some services know no way to sign in with the browser. A key never goes into the file. */
async function askToken(reason: string, dialog: Dialog): Promise<Record<string, string>> {
  dialog.tell(
    `${reason}\n\nWith a token of the service it can still work. Put the token into a variable of your shell, for example in your shell profile, and start Udon again. The file of Udon only gets the name of the variable.`,
  );
  const answer = await dialog.ask({
    message: 'The name of the variable',
    placeholder: 'for example SLACK_TOKEN',
  });
  const name = answer.trim();
  if (!VARIABLE.test(name)) {
    throw new Error('A name of a variable has only letters, numbers and "_". Nothing changed.');
  }
  return { [HEADER]: `Bearer \${${name}}` };
}

async function signIn(
  home: string,
  { name, url }: Address,
  { dialog, stopped }: { readonly dialog: Dialog; readonly stopped: AbortController },
): Promise<void> {
  await signInService({
    askAddress: async (signal) => {
      try {
        return await dialog.ask({
          message: 'Waits for your browser. If it cannot reach this computer, paste where it ended',
          placeholder: 'http://127.0.0.1…',
          signal,
        });
      } catch (error) {
        if (!signal.aborted) {
          stopped.abort();
        }
        throw error;
      }
    },
    home,
    name,
    onPage: (page) => {
      dialog.tell(`Sign in in your browser. If it does not open, use this address:\n\n${page}`);
      void openBrowser(page);
    },
    url,
  });
}

async function readTeam(repo: string): Promise<readonly Service[]> {
  try {
    const jobs = await readProjectJobs(await findProject(repo));
    return jobs?.services ?? [];
  } catch {
    // The session says what is wrong in the file of the project.
    return [];
  }
}

async function describe(
  home: string,
  { name, place }: Service,
  isOwn: boolean,
): Promise<ConnectedService> {
  const owner = isOwn ? '' : ', of the team';
  const remove = isOwn ? (['remove'] as const) : [];
  if (!('url' in place)) {
    return { changes: remove, id: name, note: `a program on this computer${owner}` };
  }
  if ('headers' in place && place.headers !== undefined) {
    return { changes: remove, id: name, note: `with a token${owner}` };
  }
  return (await hasLogin(home, name, place.url))
    ? { changes: ['sign out', ...remove], id: name, note: `signed in${owner}` }
    : { changes: ['sign in', ...remove], id: name, note: `without a sign-in${owner}` };
}

/** "monday.com" is `monday-com` in the file. */
function toName(name: string): string {
  return name
    .normalize('NFD')
    .toLowerCase()
    .replaceAll(/[^\w]+/gu, '-')
    .replaceAll(/^-+|-+$/gu, '');
}
