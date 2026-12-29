import path from 'node:path';

import { z } from 'zod';

import { listLooks, looks, planCares } from './cares.ts';
import type { WatchJob } from './jobs.ts';
import { modelNames } from './model-names.ts';
import { services } from './services.ts';
import { teamRepository } from './team-repository.ts';
import { parseYaml } from './yaml.ts';

export { listServices, writeServices } from './services.ts';
export type { Service, ServicePlace } from './services.ts';

const FILE = 'config.yaml';

/** The developer said no. Without any answer, the key is missing. */
export const NONE = 'none';
/** More is hard to follow for a person. */
const AT_ONCE = 3;
const MINUTES = 60;
const MAX_PERCENT = 100;
const WATCH_WAIT = 30;
/** The developer waits so long for the next turn, so more helps nobody. */
const MAX_WATCH_WAIT = 600;
/** A timer cannot wait much longer than three weeks. */
const MAX_MINUTES = 30_000;

/** Never a star alone, because that would open the whole network. */
const HOST = /^(?:\*\.)?[\w-]+(?:\.[\w-]+)+(?::\d+)?$/u;
const HOST_HELP = 'Name a host, for example "registry.npmjs.org" or "*.npmjs.org".';

/** `claude: [default, work]`. The first account that is free does the work. */
const accounts = z.record(
  z.string(),
  z
    .array(
      z.string().regex(/^[\w-]+$/u, 'The name of an account has only letters, numbers and "-".'),
    )
    .nonempty(),
);

const config = z.strictObject({
  /** The accounts of each provider, in their order. It holds only names, never a key. */
  accounts: accounts.default({}),
  /**
   * The hosts that a session `in-place` reaches, for example `registry.npmjs.org`. Only this file can
   * name them, never the one of a project.
   */
  'allowed-hosts': z.array(z.string().regex(HOST, HOST_HELP)).default([]),
  /** The sessions that work without a screen. */
  background: z
    .strictObject({
      /** So many work at the same time, and the others wait. */
      'at-once': z.int().positive().default(AT_ONCE),
      /** A session that worked so long stops and waits for the developer. */
      minutes: z.number().positive().max(MAX_MINUTES).default(MINUTES),
    })
    .prefault({}),
  /** The browser that the agent uses, for example `ardia`. `none` for no browser. */
  browser: z.string().optional(),
  /** What the developer cares about in every project. The agents that watch look for it. */
  cares: looks.default({}),
  /** Checks the project in a clean sandbox on this computer after each turn that changed a file. */
  'check-after-turn': z.boolean().default(true),
  /**
   * The git repository with the memory that the company shares, for example
   * `git@github.com:acme/memory.git`. Only this file can name it, never the one of a project.
   */
  'company-memory': teamRepository.optional(),
  /** With what the agent uses the programs of the developer. It never does so in a sandbox. */
  computer: z.string().optional(),
  /**
   * `auto` keeps a new sentence of the developer at once and asks before all else. `ask` always
   * asks. With `none`, no session reads or keeps a memory, and the files stay.
   */
  memory: z.enum(['auto', 'ask', NONE]).default('auto'),
  /** Names for models, for example `best`. */
  models: modelNames.default({}),
  /** The terminal calls the developer back when the work ends or needs them. */
  notifications: z.boolean().default(true),
  /**
   * What is different in one project. Its accounts replace the usual ones, so no other one gets its
   * work. The list is necessary, because a rule without one would look like a limit and be none.
   */
  projects: z.record(z.string(), z.strictObject({ accounts })).default({}),
  /** Where the agent searches the web, for example `exa` or `tavily`. */
  search: z.string().optional(),
  /** Services that the agent can use over MCP, in every project. */
  services: services.default({}),
  /** A second look at the work finds what the developer may have missed. It costs model calls. */
  'side-notes': z.boolean().default(true),
  /**
   * Udon asks at these limits before it uses more: dollars that one session pays with an API key,
   * and percent of the week of a subscription.
   */
  spending: z
    .union([
      z.literal(NONE),
      z
        .strictObject({
          dollars: z.number().positive().optional(),
          week: z.number().positive().max(MAX_PERCENT).optional(),
        })
        .refine(({ dollars, week }) => dollars !== undefined || week !== undefined, {
          error: 'Give "dollars", "week" or both, or write "none".',
        }),
    ])
    .default(NONE),
  /**
   * Many agents at the same moment for large work: when the agent decides so, only after a yes, or
   * with `none` only after `/fleet`.
   */
  'start-fleet': z.enum(['auto', 'ask', NONE]).default('auto'),
  /** So many seconds the end of a turn waits for the agents that watch. */
  'watch-wait': z.number().nonnegative().max(MAX_WATCH_WAIT).default(WATCH_WAIT),
});

export type Config = Readonly<z.infer<typeof config>>;

/** The personal config in the folder of Udon. */
export function findPersonalFile(home: string): string {
  return path.join(home, FILE);
}

/** Gives a host that somebody named, in the form of `allowed-hosts`. Throws for another form. */
export function readHost(text: string): string {
  if (!HOST.test(text)) {
    throw new Error(HOST_HELP);
  }
  return text;
}

/** Reads the personal config from the folder of Udon. Without the file, each value is the usual one. */
export async function readConfig(home: string): Promise<Config> {
  const place = findPersonalFile(home);
  const file = Bun.file(place);
  return parsePersonal((await file.exists()) ? await file.text() : '', place);
}

/** `place` tells the developer which file is wrong. */
export function parsePersonal(text: string, place = FILE): Config {
  const result = config.safeParse(parseYaml(text, place));
  if (!result.success) {
    throw new Error(`${place} is not valid:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}

/** The agents that look for what the developer cares about, in every project. */
export function planOwnCares({ cares, models }: Config): readonly WatchJob[] {
  return planCares(listLooks(cares), { models, name: 'you-care' });
}
