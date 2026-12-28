import type { Dirent } from 'node:fs';
import { readdir, realpath } from 'node:fs/promises';
import path from 'node:path';

import { listRemoteHosts } from './remote-hosts.ts';

/** A project with 164,000 folders takes about 2 seconds. */
const MAX_SEARCH_MS = 30_000;
const FOLDERS_AT_ONCE = 256;
const REPOSITORIES_AT_ONCE = 8;
const GIT = '.git';
const POINTER = /^gitdir: (?<target>.+)$/mu;

/** What nobody may change while an agent works in a project, and where nobody may send it. */
export interface Repositories {
  /** The folders with the commits and the settings. */
  readonly gitFolders: readonly string[];
  readonly remoteHosts: readonly string[];
}

/**
 * Looks at the repository of the project, and at each one inside of it. Rejects when it cannot look
 * into each folder in time, because one that it misses has no guard.
 */
export async function findRepositories(project: string): Promise<Repositories> {
  const places = await searchPlaces(project).catch((error: unknown) => {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Udon cannot look for all Git repositories in ${project}, so it cannot guard them: ${reason}`,
      { cause: error },
    );
  });
  const found: Repositories[] = [{ gitFolders: [path.join(project, GIT)], remoteHosts: [] }];
  for (let at = 0; at < places.length; at += REPOSITORIES_AT_ONCE) {
    const some = places.slice(at, at + REPOSITORIES_AT_ONCE);
    found.push(...(await Promise.all(some.map(async (place) => readRepository(place)))));
  }
  return {
    gitFolders: [...new Set(found.flatMap(({ gitFolders }) => gitFolders))],
    remoteHosts: [...new Set(found.flatMap(({ remoteHosts }) => remoteHosts))],
  };
}

async function readRepository(place: string): Promise<Repositories> {
  const [gitFolders, remoteHosts] = await Promise.all([
    followPlace(place),
    listRemoteHosts(path.dirname(place)),
  ]);
  return { gitFolders, remoteHosts };
}

/** Gives each `.git` in the project, a file or a folder. No folder is left out, also no package. */
async function searchPlaces(project: string): Promise<readonly string[]> {
  const deadline = performance.now() + MAX_SEARCH_MS;
  const places: string[] = [];
  const folders = [project];
  while (folders.length > 0) {
    if (performance.now() > deadline) {
      throw new Error('the project has too many folders');
    }
    const some = folders.splice(-FOLDERS_AT_ONCE);
    const entries = await Promise.all(some.map(async (folder) => listFolder(folder)));
    for (const entry of entries.flat()) {
      const file = path.join(entry.parentPath, entry.name);
      // MacOS finds a folder also by the name in capital letters.
      if (entry.name.toLowerCase() === GIT) {
        places.push(file);
      } else if (entry.isDirectory()) {
        folders.push(file);
      }
    }
  }
  return places;
}

async function listFolder(folder: string): Promise<readonly Dirent[]> {
  try {
    return await readdir(folder, { withFileTypes: true });
  } catch (error) {
    // Another program can delete a folder during the search.
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      return [];
    }
    throw error;
  }
}

/** Gives the place itself, and the folders that it leads to when it is a file or a link. */
async function followPlace(place: string): Promise<readonly string[]> {
  const target = await readPointer(place);
  if (target === undefined) {
    return [place, await findReal(place)];
  }
  const common = path.join(target, 'commondir');
  const shared = (await isFile(common)) ? await Bun.file(common).text() : '';
  return [place, target, await findReal(path.resolve(target, shared.trim()))];
}

/** A submodule and a work tree have a file that names their Git folder. */
async function readPointer(place: string): Promise<string | undefined> {
  if (!(await isFile(place))) {
    return undefined;
  }
  const { target } = POINTER.exec(await Bun.file(place).text())?.groups ?? {};
  return target === undefined
    ? undefined
    : findReal(path.resolve(path.dirname(place), target.trim()));
}

async function isFile(name: string): Promise<boolean> {
  return Bun.file(name).exists();
}

/** The system judges the real place. What is not there yet keeps its name. */
async function findReal(name: string): Promise<string> {
  try {
    return await realpath(name);
  } catch {
    return name;
  }
}
