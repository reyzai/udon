import { IN_PLACE } from '@udon/events';
import { findRepositories, refuseHome } from '@udon/workspace';
import type { JobRecord, SessionRow } from '@udon/workspace';

import { findState, NO_SANDBOX } from './job-places.ts';
import { copyFor } from './leave-project.ts';
import type { OpenSessionOptions } from './options.ts';
import { openOwnFolder } from './own-folder.ts';
import type { Workplace } from './workplace.ts';

const HOSTS = {
  few: 'reaches only hosts that the developer allowed. So do not commit, push or install packages',
  internet:
    'reaches public hosts by name, but not the hosts of the Git remotes. To install a package, keep the cache of its manager in $TMPDIR, for example with BUN_INSTALL_CACHE_DIR, npm_config_cache or PIP_CACHE_DIR. Do not commit or push',
} as const;

type OwnPlaceOptions = Pick<OpenSessionOptions, 'home' | 'openInPlace' | 'runner'>;

interface OwnPlaceNeeds {
  readonly record: JobRecord;
  readonly row: SessionRow;
}

interface OwnPlace {
  /** `none`, or `in-place` for a wall. */
  readonly name: string;
  readonly project: string;
  /** The folder of the session: the project itself, or a copy of it. */
  readonly wanted: string;
}

/** Works right on this computer, with a wall or without one. */
export async function openOwnPlace(
  { home, openInPlace, runner }: OwnPlaceOptions,
  { record, row }: OwnPlaceNeeds,
  { name, project, wanted }: OwnPlace,
): Promise<Workplace> {
  const own =
    wanted === project
      ? { folder: row.repo, leaving: { home, place: name, project, record, sessionId: row.id } }
      : { copyOf: { project, state: findState(home, row.id) }, folder: wanted };
  if (name === NO_SANDBOX) {
    return openOwnFolder({ ...own, runner });
  }
  await refuseHome(project, home);
  // The session can start further down in the project, and its agent works in all of it.
  const { gitFolders, remoteHosts } = await findRepositories(wanted);
  const wall = await openInPlace({
    deniedHosts: remoteHosts,
    folder: wanted,
    readOnly: gitFolders,
  });
  return {
    ...openOwnFolder({ ...own, runner: wall }),
    describe: () => ({ folder: own.folder, hasWall: true }),
    keep: () => {
      record.saveJob(row.id, { folder: wanted, provider: name, sandbox: '' });
    },
    limits: `A wall holds each command: it writes only in the project and in $TMPDIR, .git is read-only, it makes no repository anywhere, also none for a test, and it ${HOSTS[wall.hasInternet ? 'internet' : 'few']}, and look for no way around it. Say in your answer what the developer has to do themselves.`,
    sandbox: IN_PLACE,
    wall,
    writeFile: wall.writeFile,
    [Symbol.asyncDispose]: async () => wall[Symbol.asyncDispose](),
  };
}

/** Starts a session in a copy of its own, because nobody looks at its work. */
export async function openOwnCopy(
  options: OwnPlaceOptions,
  needs: OwnPlaceNeeds,
  { name, project }: Omit<OwnPlace, 'wanted'>,
): Promise<Workplace> {
  const { record, row } = needs;
  const folder = await copyFor({ home: options.home, project, sessionId: row.id });
  return {
    ...(await openOwnPlace(options, needs, { name, project, wanted: folder })),
    keep: () => {
      record.saveJob(row.id, { folder, provider: name, sandbox: '' });
    },
  };
}
