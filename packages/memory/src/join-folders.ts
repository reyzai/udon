import type { MemoryStore } from '@udon/provider-api';

import { MAX_NAME_CHARS } from './memory-folder.ts';

/** Moves all memories. One whose name is taken by another text gets a number, so none is lost. */
export async function joinFolders(from: MemoryStore, target: MemoryStore): Promise<void> {
  for (const name of await from.list()) {
    const text = await from.read(name);
    if (text !== '') {
      await add(target, name, text);
      await from.replace(name, { before: text, next: '' });
    }
  }
}

async function add(target: MemoryStore, name: string, text: string): Promise<void> {
  let free = name;
  for (let count = 2; !(await holds(target, free, text)); count += 1) {
    const ending = `-${count}`;
    free = name.slice(0, MAX_NAME_CHARS - ending.length) + ending;
  }
}

/** The text can be there already, because another session does the same or a crash came before. */
async function holds(target: MemoryStore, name: string, text: string): Promise<boolean> {
  return (
    (await target.replace(name, { before: '', next: text })) || (await target.read(name)) === text
  );
}
