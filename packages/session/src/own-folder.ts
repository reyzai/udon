import type { CommandRunner } from '@udon/provider-api';
import { prepareCopyDelivery } from '@udon/workspace';

import { leaveProject } from './leave-project.ts';
import type { LeaveOptions } from './leave-project.ts';
import type { Workplace } from './workplace.ts';

export interface OwnFolderOptions {
  /** What a copy of its own needs. Missing when the session has one. */
  readonly leaving?: LeaveOptions;
  readonly folder: string;
  readonly runner: CommandRunner;
  /** The session had a sandbox and a copy before, and it works in that copy now. */
  readonly copyOf?: { readonly project: string; readonly state: string } | undefined;
}

/** Works right on this computer, without a wall. */
export function openOwnFolder({ copyOf, folder, leaving, runner }: OwnFolderOptions): Workplace {
  return {
    describe: () => ({ folder }),
    env: Bun.env,
    folder,
    isCopy: copyOf !== undefined,
    keep: () => {
      // The files belong to the developer.
    },
    ...(leaving !== undefined && { leaveProject: async () => leaveProject(leaving) }),
    ownFolder: folder,
    ...(copyOf !== undefined && {
      prepareDelivery: async () =>
        prepareCopyDelivery({ folder, state: copyOf.state }, copyOf.project),
    }),
    runner,
    sandbox: null,
    stayAwake: () => {
      // The computer of the developer does not stop.
    },
    [Symbol.asyncDispose]: async () => {
      // There is nothing to close.
    },
  };
}
