import { constants } from 'node:fs';
import { cp, exists, lstat, mkdir, realpath, rename, rm } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';

import { openFolder } from './folder-side.ts';
import { readLine } from './git.ts';
import type { Git } from './git.ts';
import { Privacy } from './privacy.ts';
import { openFileRecord, openOwnGit } from './record-of-files.ts';

export { findRepositories } from './git-folders.ts';
export { findCommit } from './work-commit.ts';
export type { WorkCommit } from './work-commit.ts';

const NO_REPOSITORY = 128;

/**
 * Gives the folder of the whole repository, or the folder itself when it is in none. The settings
 * of a repository can name any other folder as its files, so a download could open the project of
 * somebody else. Only the place of `.git` counts.
 */
export async function findProject(folder: string): Promise<string> {
  const root = await readLine(
    openOwnGit(folder)(['rev-parse', '--show-toplevel'], { answers: [0, NO_REPOSITORY] }),
  );
  return root === '' ? folder : findNearest(await realpath(folder));
}

/** Gives the first folder on the way up that has a `.git`, or the start when none has it. */
async function findNearest(start: string): Promise<string> {
  for (let folder = start; folder !== path.dirname(folder); folder = path.dirname(folder)) {
    if (await exists(path.join(folder, '.git'))) {
      return folder;
    }
  }
  return start;
}

/**
 * Gives the same folder for all work trees of a repository: the first work tree, or the repository
 * itself when it has none. A folder that the repository does not know as its work tree is a project
 * of its own.
 */
export async function findSharedProject(folder: string): Promise<string> {
  const [project, [own, common]] = await Promise.all([findProject(folder), askGitFolders(folder)]);
  if (own === undefined || common === undefined || !(await isConfirmed(project, own, common))) {
    return project;
  }
  return path.basename(common) === '.git' ? path.dirname(common) : common;
}

/**
 * A downloaded folder can name any repository of this computer as its own. So the repository has to
 * name the folder too, in a file that only its owner can write.
 */
async function isConfirmed(project: string, own: string, common: string): Promise<boolean> {
  const note = Bun.file(path.join(own, 'gitdir'));
  if (path.dirname(own) !== path.join(common, 'worktrees') || !(await note.exists())) {
    return false;
  }
  const text = await note.text();
  const named = path.resolve(own, text.trim());
  return (await exists(named)) && (await realpath(named)) === path.join(project, '.git');
}

/** The Git folder of this work tree, and the one that all of them share. Empty without a repository. */
async function askGitFolders(folder: string): Promise<readonly string[]> {
  const found = await readLine(
    openOwnGit(folder)(['rev-parse', '--git-dir', '--git-common-dir'], {
      answers: [0, NO_REPOSITORY],
    }),
  );
  const names = found === '' ? [] : found.split('\n');
  return Promise.all(names.map(async (name) => realpath(path.resolve(folder, name))));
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
