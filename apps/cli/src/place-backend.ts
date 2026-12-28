import { IN_PLACE } from '@udon/events';
import type { SandboxProvider } from '@udon/provider-api';
import { NO_SANDBOX } from '@udon/session';
import type { Backend, KnownPlace } from '@udon/tui';

import { listSandboxes } from './home.ts';

const HERE_IN_PLACE: KnownPlace = {
  hasWall: true,
  id: IN_PLACE,
  isHere: true,
  isRemote: false,
  name: 'Your folder with a wall',
  state: 'ready',
};

/** The places where a session can work, for the screen. */
export function createPlaceBackend(home: string): Pick<Backend, 'connectPlace' | 'listPlaces'> {
  const providers = listSandboxes(home);
  return {
    connectPlace: async (id, key) => {
      await providers.find(({ name }) => name === id)?.account?.connect(key);
    },
    listPlaces: async (current) => {
      const here = await findHere(providers, current);
      const known = providers.filter(({ name, title }) => title !== undefined || name === here);
      return [
        {
          hasWall: false,
          id: NO_SANDBOX,
          isHere: here === NO_SANDBOX,
          isRemote: false,
          name: 'Your folder',
          state: 'ready',
        },
        // Only `--sandbox` opens a session there, and then the list has to show where it is.
        ...(here === IN_PLACE ? [HERE_IN_PLACE] : []),
        ...(await Promise.all(known.map(async (one) => describe(one, here)))),
      ];
    },
  };
}

/** A session that did not open yet can have the name `local`, which stands for one of several. */
async function findHere(providers: readonly SandboxProvider[], current: string): Promise<string> {
  try {
    const chosen = await providers.find(({ name }) => name === current)?.choose?.();
    return chosen?.name ?? current;
  } catch {
    // No engine runs, so the session is nowhere.
    return current;
  }
}

async function describe(provider: SandboxProvider, here: string): Promise<KnownPlace> {
  const { check, isRemote = false, name, title } = provider;
  return {
    hasWall: true,
    id: name,
    isHere: name === here,
    isRemote,
    name: title ?? name,
    ...((await check?.()) ?? { state: 'ready' }),
  };
}
