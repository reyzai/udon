import { mkdtemp, realpath } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import type { FakeStep } from '@udon/model-fake';

import { createDesk } from './desk.fixture.ts';
import type { Desk } from './desk.fixture.ts';
import { git } from './shared-files.fixture.ts';

export const IN_PLACE = ['--sandbox', 'in-place'] as const;
/** What macOS and Linux say. */
export const REFUSED = /Operation not permitted|Read-only file system/u;
export const RESULTS = { repeat: 'results' } as const;
export const SEATBELT = Bun.which('sandbox-exec');
export const hasPrograms =
  SEATBELT !== null || ['bwrap', 'socat', 'rg'].every((name) => Bun.which(name) !== null);

export interface Guarded extends Desk {
  /** A folder that belongs neither to the project nor to the temporary files of Udon. */
  readonly outside: string;
  readonly remote: string;
}

/** A project with one commit and a remote on this computer. */
export async function createGuardedDesk(): Promise<Guarded> {
  const desk = await createDesk();
  const outside = await realpath(await mkdtemp(path.join(tmpdir(), 'o-')));
  const remote = path.join(outside, 'remote.git');
  await git(outside, 'init', '--quiet', '--bare', remote);
  await git(desk.repo, 'init', '--quiet');
  // Without a name, git makes no commit anywhere, and a test would prove nothing.
  await git(desk.repo, 'config', 'user.name', 'Dev');
  await git(desk.repo, 'config', 'user.email', 'dev@example.com');
  await git(desk.repo, 'add', '.');
  await git(desk.repo, 'commit', '--quiet', '-m', 'first');
  await git(desk.repo, 'remote', 'add', 'origin', remote);
  return { ...desk, outside, remote };
}

export function bash(command: string): FakeStep {
  return { args: { command }, tool: 'bash' };
}
