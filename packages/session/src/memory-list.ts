import { openStores, readMemory } from '@udon/memory';
import type { MemoryText } from '@udon/memory';
import type { MemoryStore, SharedMemory, SharedMemoryStore } from '@udon/provider-api';

import { findMemoryProject } from './memory-project.ts';

/** One thing that Udon remembers. */
export interface KnownMemory
  extends MemoryText, Partial<Pick<SharedMemory, 'author' | 'state' | 'writtenAt'>> {
  readonly name: string;
  /** `personal` is about the developer, in every project. A team shares `company`. */
  readonly scope: 'company' | 'personal' | 'project';
  /** The whole file. */
  readonly text: string;
}

/** All memories that count in this folder. This does not ask the store of the company for news. */
export async function listMemories(
  home: string,
  repo: string,
  company?: SharedMemoryStore,
): Promise<readonly KnownMemory[]> {
  const stores = openStores(home, await findMemoryProject(home, repo), company);
  const found = await Promise.all([
    listStore(stores.project, 'project'),
    listStore(stores.personal, 'personal'),
    stores.company === undefined ? [] : listCompany(stores.company),
  ]);
  return found.flat();
}

/**
 * Gives false when the memory changed since the developer read it, and then it stays. A change that
 * the others do not have only leaves this computer.
 */
export async function forgetMemory(
  home: string,
  repo: string,
  {
    company,
    memory: { name, scope, state, text },
  }: {
    readonly company?: SharedMemoryStore | undefined;
    readonly memory: Pick<KnownMemory, 'name' | 'scope' | 'text'> & {
      readonly state?: KnownMemory['state'] | undefined;
    };
  },
): Promise<boolean> {
  const store = openStores(home, await findMemoryProject(home, repo), company)[scope];
  if (store === undefined) {
    return false;
  }
  return state === 'late' || state === 'waits'
    ? (company?.takeBack(name, text) ?? false)
    : store.replace(name, { before: text, next: '' });
}

/** With the changes of this person that the others do not have. */
export async function listCompany(store: SharedMemoryStore): Promise<readonly KnownMemory[]> {
  const all = await store.listAll();
  return all.map(({ author, name, state, text, writtenAt }) => {
    const { details, fact } = readMemory(text);
    return { author, details, fact, name, scope: 'company', state, text, writtenAt };
  });
}

export async function listStore(
  store: MemoryStore,
  scope: KnownMemory['scope'],
): Promise<readonly KnownMemory[]> {
  const names = await store.list();
  const all = await Promise.all(
    names.map(async (name): Promise<KnownMemory> => {
      const text = await store.read(name);
      const { details, fact } = readMemory(text);
      return { details, fact, name, scope, text };
    }),
  );
  return all.filter(({ fact }) => fact !== '');
}
