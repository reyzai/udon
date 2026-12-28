import type { FakeStep } from '@udon/model-fake';

import type { Desk } from './desk.fixture.ts';

/** Udon makes it from the first words of the fact. */
export const NAME = 'always-use-bun-here-because';
export const FACT = 'Always use bun here, because the lockfile is from bun.';

export function remember(change: object = {}): FakeStep {
  const args = {
    fact: FACT,
    name: 'package-manager',
    scope: 'project',
    ...change,
  };
  return { args, tool: 'remember' };
}

/** The memories stay with Udon, and never in the project. */
export async function readProjectMemory(desk: Desk): Promise<string> {
  const [file] = await findFiles(desk);
  return file === undefined ? '' : Bun.file(file).text();
}

export async function findFiles(desk: Desk): Promise<readonly string[]> {
  const glob = new Bun.Glob('memory/projects/repo-*/*.md');
  return Array.fromAsync(glob.scan({ absolute: true, cwd: desk.home }));
}
