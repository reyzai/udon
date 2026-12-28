import { constants } from 'node:fs';
import { cp, exists, lstat, mkdir, realpath, rename, rm } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';

import { openFolder } from './folder-side.ts';
import { readLine } from './git.ts';
import type { Git } from './git.ts';
import { Privacy } from './privacy.ts';
import { openFileRecord, openOwnGit } from './record-of-files.ts';

export { findCommit } from './work-commit.ts';
export type { WorkCommit } from './work-commit.ts';

const NO_REPOSITORY = 128;

/** Gives the folder of the whole repository, or the folder itself when it is in none. */
export async function findProject(folder: string): Promise<string> {
  const root = await readLine(
    openOwnGit(folder)(['rev-parse', '--show-toplevel'], { answers: [0, NO_REPOSITORY] }),
  );
  return root === '' ? folder : root;
}

/** The folders with the commits and the settings of a project. A work tree shares one of them. */
export async function findGitFolders(project: string): Promise<readonly string[]> {
  const found = await readLine(
    openOwnGit(project)(['rev-parse', '--path-format=absolute', '--git-dir', '--git-common-dir'], {
      answers: [0, NO_REPOSITORY],
    }),
  );
  return [
    ...new Set([path.join(project, '.git'), ...found.split('\n').filter((line) => line !== '')]),
  ];
}

/** A home folder is no project. The sandbox would get all of it, and also the files of Udon. */
export async function refuseHome(project: string, home: string): Promise<void> {
  // A link can lead to either of them.
  const [place, ...homes] = await Promise.all(
    [project, home, homedir()].map(async (one) => realpath(one)),
  );
  if (place !== undefined && homes.some((one) => isInside(one, place))) {
    throw new Error(
      `${project} holds your home folder or the files of Udon, so it cannot go into a sandbox. Start Udon in the folder of a project.`,
    );
  }
}

function isInside(file: string, folder: string): boolean {
  const way = path.relative(folder, file);
  return way !== '..' && !way.startsWith(`..${path.sep}`) && !path.isAbsolute(way);
}

/**
 * Copies a project into a folder of its own, with everything that the developer has there: changes
 * without a commit, private files and installed packages. The disk shares the content of both where
 * it can, so a copy is fast and small. The copy has its own `.git`, so no branch of the project moves.
 */
export async function copyProject(project: string, job: string): Promise<void> {
  await mkdir(path.dirname(job), { mode: 0o700, recursive: true });
  await cp(project, job, {
    filter: async (file) => {
      // A running program leaves these. They are no files, and nobody can copy them.
      const found = await lstat(file);
      return !found.isSocket() && !found.isFIFO();
    },
    mode: constants.COPYFILE_FICLONE,
    recursive: true,
    verbatimSymlinks: true,
  });
  await separate(project, job);
}

/** Copies a project for a session without a sandbox, and records what the copy starts with. */
export async function startCopy(
  project: string,
  { folder, state }: { readonly folder: string; readonly state: string },
): Promise<void> {
  // A crash can leave a half copy.
  await rm(path.dirname(folder), { force: true, recursive: true });
  await rm(state, { force: true, recursive: true });
  await copyProject(project, folder);
  const { empty, git, trees } = await openFileRecord(state, folder);
  const privacy = await new Privacy(state, trees).load();
  const line = trees.openLine('refs/udon/folder');
  line.add(empty, 'sent');
  line.add(await openFolder(folder, git, privacy).read(empty), 'sent');
}

async function separate(project: string, job: string): Promise<void> {
  const place = path.join(job, '.git');
  if (!(await exists(place))) {
    return;
  }
  const found = await lstat(place);
  if (found.isDirectory()) {
    // These belong to the project: a lock of a git that runs now, and its other work folders.
    await rm(path.join(place, 'index.lock'), { force: true });
    await rm(path.join(place, 'worktrees'), { force: true, recursive: true });
    return;
  }
  // A work folder of git only points to the repository. Two folders must not share that place.
  await rm(place, { force: true, recursive: true });
  const clone = `${job}.clone`;
  const own = openOwnGit(project);
  await own(['clone', '--quiet', '--no-checkout', '--no-local', project, clone]);
  await rename(path.join(clone, '.git'), place);
  await rm(clone, { force: true, recursive: true });
  const git = openOwnGit(job);
  await copyRemotes(own, git);
  await git(['reset', '--quiet'], { answers: [0, NO_REPOSITORY] });
}

/** A clone knows only the folder that it came from. */
async function copyRemotes(from: Git, to: Git): Promise<void> {
  await to(['remote', 'remove', 'origin']);
  const { output } = await from(['config', '--get-regexp', String.raw`^remote\..*\.url$`], {
    answers: [0, 1],
  });
  for (const line of output.toString().split('\n').filter(Boolean)) {
    const [key = '', ...url] = line.split(' ');
    await to(['remote', 'add', key.slice('remote.'.length, -'.url'.length), url.join(' ')]);
  }
}
