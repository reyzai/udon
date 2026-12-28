import type { Sandbox } from '@udon/provider-api';

import { Forwards } from './forwards.ts';
import { readMachine } from './machine.ts';
import type { Machine } from './machine.ts';
import type { SandboxPlaceOptions } from './workplace.ts';

/** What the developer can know about where a session works. */
export interface Place {
  /** The files on this computer. */
  readonly folder: string;
  /** The session works right in `folder`, and a wall holds it there. */
  readonly hasWall?: boolean;
  /** Missing when the agent works in the folder of the developer. */
  readonly sandbox?: Pick<Sandbox, 'folder' | 'isOnSharedMachine'> & {
    /** The provider. */
    readonly name: string;
    readonly machine: Machine;
  };
}

export interface PlaceReader extends AsyncDisposable {
  readonly view: {
    readonly describe: () => Promise<Place>;
    /** Opens a server on this computer. Gives nothing when that is not possible. */
    readonly openPort: (port: number) => Promise<number | undefined>;
    /** Closes it on this computer. The server goes on. */
    readonly closePort: (port: number) => Promise<void>;
  };
}

/** Looks at the machine of a sandbox. The servers of the allowed recipe open on this computer too. */
export function createPlaceReader(
  folder: string,
  sandbox: Sandbox,
  { project, provider, record }: Pick<SandboxPlaceOptions, 'project' | 'provider' | 'record'>,
): PlaceReader {
  const forwards = new Forwards(sandbox);
  return {
    view: {
      closePort: async (port) => forwards.close(port),
      describe: async () => {
        const machine = await readMachine(sandbox);
        // The developer can allow the recipe while the session runs.
        const ports = await forwards.follow(machine.ports, record.trustedPorts(project));
        return {
          folder,
          sandbox: {
            folder: sandbox.folder,
            isOnSharedMachine: sandbox.isOnSharedMachine,
            machine: { ...machine, ports },
            name: provider.name,
          },
        };
      },
      openPort: async (port) => forwards.open(port),
    },
    [Symbol.asyncDispose]: async () => forwards[Symbol.asyncDispose](),
  };
}
