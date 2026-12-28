import path from 'node:path';

import type { MemoryStore, SharedMemoryStore } from '@udon/provider-api';

import { joinFolders } from './join-folders.ts';
import { MemoryFolder } from './memory-folder.ts';

const ID_CHARS = 12;

export interface MemoryStores {
  /** What a team shares. Missing when the developer named no place for it. */
  readonly company?: SharedMemoryStore | undefined;
  /** About the developer, for every project. */
  readonly personal: MemoryStore;
  /** About one project. */
  readonly project: MemoryStore;
}

/**
 * The one place that knows where the memories are. They stay out of the project, because everybody
 * who sees a repository can read what is in it. The personal ones and those of a project never leave
 * this computer. Only `company` does, and the caller brings its store.
 */
export function openStores(
  home: string,
  project: string,
  company?: SharedMemoryStore,
): MemoryStores {
  return {
    company,
    personal: new MemoryFolder(path.join(home, 'memory', 'personal')),
    project: openProject(home, project),
  };
}

/**
 * Brings the memories of other folders to a project. Until 2026-12-29, each work tree of a
 * repository had memories of its own.
 */
export async function joinMemories(
  home: string,
  project: string,
  others: readonly string[],
): Promise<void> {
  const target = openProject(home, project);
  for (const other of others.filter((one) => one !== project)) {
    await joinFolders(openProject(home, other), target);
  }
}

function openProject(home: string, project: string): MemoryFolder {
  return new MemoryFolder(path.join(home, 'memory', 'projects', nameProject(project)));
}

/** A person can find the folder by its name, and two projects with the same name stay apart. */
function nameProject(project: string): string {
  const id = new Bun.CryptoHasher('sha256').update(project).digest('hex').slice(0, ID_CHARS);
  return `${path.basename(project).replaceAll(/[^\w.-]/gu, '-')}-${id}`;
}
