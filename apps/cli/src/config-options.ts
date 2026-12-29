import type { Config } from '@udon/config';
import { openInPlaceSandbox } from '@udon/sandbox-local';
import type { OpenSessionOptions } from '@udon/session';

import { findAbilities } from './abilities.ts';
import { findCompanyMemory } from './company-memory.ts';

/** What counts for one run without a screen. */
export interface RunLimits {
  /** Commands reach every public host. */
  readonly allowInternet?: boolean | undefined;
  /** These stay closed, whatever else is open. */
  readonly denyHost?: readonly string[] | undefined;
}

/** What the personal file says about each session, with a screen and without one. */
export function readOptions(
  home: string,
  config: Config,
  { allowInternet = false, denyHost = [] }: RunLimits = {},
): Pick<
  OpenSessionOptions,
  | 'abilities'
  | 'company'
  | 'memory'
  | 'needsWall'
  | 'openInPlace'
  | 'spending'
  | 'startFleet'
  | 'watchWait'
> {
  return {
    abilities: findAbilities(home, config),
    company: findCompanyMemory(home, config),
    memory: config.memory,
    needsWall: allowInternet || denyHost.length > 0,
    openInPlace: async ({ deniedHosts, ...wanted }) =>
      openInPlaceSandbox(
        { ...wanted, deniedHosts: [...deniedHosts, ...denyHost] },
        { allowedHosts: config['allowed-hosts'], hasInternet: allowInternet },
      ),
    spending: config.spending,
    startFleet: config['start-fleet'],
    watchWait: config['watch-wait'],
  };
}
