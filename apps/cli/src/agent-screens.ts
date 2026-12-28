import { mkdir, mkdtemp, realpath, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import type { GuestStep, Picture } from '@udon/events';
import { connectScreen, listScreens } from '@udon/session-host';
import type { ConnectedScreen, ScreenInfo } from '@udon/session-host';

import { findHome, FOR_AGENT, nameUdon } from './home.ts';

const START_MS = 20_000;
const STOP_MS = 3000;
const RETRY_MS = 50;
/** Two pictures of Udon, so that a key shows what it did. */
const DRAW_MS = 300;
const WAIT_SECONDS = 30;
const SECOND_MS = 1000;

export type AgentStep =
  | GuestStep
  | { readonly waitFor: string; readonly seconds?: number | undefined }
  | { readonly waitUntilDone: true; readonly seconds?: number | undefined }
  | { readonly waitUntilGone: string; readonly seconds?: number | undefined };

export interface NewScreen {
  readonly folder: string;
  readonly home?: string | undefined;
  readonly args: readonly string[];
  readonly env: Readonly<Record<string, string>>;
  readonly columns: number;
  readonly rows: number;
}

type Infos = readonly ScreenInfo[];

interface Used {
  readonly screen: ConnectedScreen;
  /** Missing when the screen belongs to the developer. */
  readonly stop?: () => Promise<void>;
}

/** The screens of Udon that one agent uses: those that the developer shares, and its own. */
export class AgentScreens implements AsyncDisposable {
  readonly #used = new Map<number, Used>();
  readonly #readName: () => string;

  /** The developer sees the name above what the agent writes. */
  public constructor(readName: () => string) {
    this.#readName = readName;
  }

  public async list(): Promise<{ readonly own: Infos; readonly shared: Infos }> {
    const shared = await listScreens(findHome());
    const own = await Promise.all(
      [...this.#used.values()]
        .filter(({ screen, stop }) => stop !== undefined && !screen.isClosed())
        .map(async ({ screen }) => screen.info()),
    );
    return { own, shared };
  }

  /** Starts an Udon that nobody else sees, with a record and settings of its own. */
  public async open(wanted: NewScreen): Promise<number> {
    const home = await chooseOwnHome(wanted.home);
    const { columns: cols, rows } = wanted;
    const udon = Bun.spawn([...nameUdon(), ...wanted.args], {
      cwd: await realpath(wanted.folder),
      env: {
        ...Bun.env,
        ...wanted.env,
        COLORTERM: 'truecolor',
        [FOR_AGENT]: '1',
        TERM: 'xterm-256color',
        UDON_HOME: home.folder,
      },
      terminal: {
        cols,
        data: () => {
          // The screen itself says what it shows.
        },
        rows,
      },
      windowsHide: true,
    });
    const stop = async (): Promise<void> => {
      udon.kill();
      await Promise.race([udon.exited, Bun.sleep(STOP_MS)]);
      if (home.isNew) {
        await rm(home.folder, { force: true, recursive: true });
      }
    };
    const deadline = performance.now() + START_MS;
    while (performance.now() < deadline && udon.exitCode === null) {
      const screen = await connectScreen(home.folder, udon.pid);
      if (screen !== undefined) {
        this.#used.set(udon.pid, { screen, stop });
        await Bun.sleep(DRAW_MS);
        return udon.pid;
      }
      await Bun.sleep(RETRY_MS);
    }
    await stop();
    throw new Error('Udon did not open. Run the same command in a terminal to see why.');
  }

  public async read(id: number): Promise<Picture> {
    return this.#use(id, async (screen) => screen.read());
  }

  /** Does one step after the other, and gives what the screen shows then. */
  public async act(id: number, steps: readonly AgentStep[]): Promise<Picture> {
    return this.#use(id, async (screen) => doSteps(screen, steps));
  }

  /** Ends an own screen. A screen of the developer goes on. */
  public async close(id: number): Promise<void> {
    const used = this.#used.get(id);
    this.#used.delete(id);
    used?.screen.close();
    await used?.stop?.();
  }

  public async [Symbol.asyncDispose](): Promise<void> {
    await Promise.all([...this.#used.keys()].map(async (id) => this.close(id)));
  }

  /** The developer can end the sharing while the agent uses the screen. */
  async #use(id: number, act: (screen: Used['screen']) => Promise<Picture>): Promise<Picture> {
    const screen = await this.#find(id);
    try {
      return await act(screen);
    } catch (error) {
      throw screen.isClosed() ? createClosedError(id) : error;
    }
  }

  async #find(id: number): Promise<Used['screen']> {
    const used = this.#used.get(id);
    if (used !== undefined && !used.screen.isClosed()) {
      return used.screen;
    }
    await this.close(id);
    const screen = await connectScreen(findHome(), id, this.#readName());
    if (screen === undefined) {
      throw createClosedError(id);
    }
    this.#used.set(id, { screen });
    return screen;
  }
}

function createClosedError(id: number): Error {
  return new Error(`No screen ${id} is open to you. The developer shares one with /share.`);
}

async function doSteps(screen: Used['screen'], steps: readonly AgentStep[]): Promise<Picture> {
  for (const step of steps) {
    if ('waitUntilDone' in step) {
      // A question needs an answer first, so the agent must see it.
      await waitUntil(screen, step.seconds, ({ state }) => state !== 'works');
      // The picture shows the end a moment later.
      await Bun.sleep(DRAW_MS);
    } else if ('waitFor' in step) {
      await waitUntil(screen, step.seconds, ({ text }) => text.includes(step.waitFor));
    } else if ('waitUntilGone' in step) {
      await waitUntil(screen, step.seconds, ({ text }) => !text.includes(step.waitUntilGone));
    } else {
      await screen.act(step);
      await Bun.sleep(DRAW_MS);
    }
  }
  return screen.read();
}

async function waitUntil(
  screen: Used['screen'],
  seconds: number | undefined,
  isReady: (picture: Picture) => boolean,
): Promise<void> {
  const limit = seconds ?? WAIT_SECONDS;
  const deadline = performance.now() + limit * SECOND_MS;
  let picture = await screen.read();
  while (!isReady(picture)) {
    if (performance.now() > deadline) {
      throw new Error(`This did not happen in ${limit} seconds. It shows:\n${picture.text}`);
    }
    await Bun.sleep(RETRY_MS);
    picture = await screen.read();
  }
}

/** An own Udon has no developer who answers, so it never gets the record and the logins of one. */
async function chooseOwnHome(
  wanted: string | undefined,
): Promise<{ readonly folder: string; readonly isNew: boolean }> {
  if (wanted === undefined) {
    return { folder: await realpath(await mkdtemp(path.join(tmpdir(), 'udon-'))), isNew: true };
  }
  // Another name can lead to the same folder, for example a link.
  await mkdir(path.resolve(wanted), { mode: 0o700, recursive: true });
  const folder = await realpath(wanted);
  if (await isSameFolder(folder, findHome())) {
    throw new Error('This is the folder of the developer. Name another one, or none.');
  }
  return { folder, isNew: false };
}

/** Compares the folders and not their names, because the file system can ignore upper case. */
async function isSameFolder(one: string, other: string): Promise<boolean> {
  try {
    const [first, second] = await Promise.all([stat(one), stat(other)]);
    return first.dev === second.dev && first.ino === second.ino;
  } catch {
    // The developer has no folder yet.
    return one === other;
  }
}
