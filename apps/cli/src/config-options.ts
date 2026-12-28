import type { Config } from '@udon/config';
import { openInPlaceSandbox } from '@udon/sandbox-local';
import type { OpenSessionOptions } from '@udon/session';

import { findAbilities } from './abilities.ts';
import { findCompanyMemory } from './company-memory.ts';

/** What the personal file says about each session, with a screen and without one. */
export function readOptions(
  home: string,
  config: Config,
): Pick<
  OpenSessionOptions,
  'abilities' | 'company' | 'memory' | 'openInPlace' | 'spending' | 'startFleet'
> {
  return {
    abilities: findAbilities(home, config),
    company: findCompanyMemory(home, config),
    memory: config.memory,
    openInPlace: async (wanted) => openInPlaceSandbox(wanted, config['allowed-hosts']),
    spending: config.spending,
    startFleet: config['start-fleet'],
  };
}
