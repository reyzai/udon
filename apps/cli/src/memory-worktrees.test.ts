import { expect, setDefaultTimeout, test } from 'bun:test';
import { rename } from 'node:fs/promises';
import path from 'node:path';

import { createDesk } from './desk.fixture.ts';
import type { Desk } from './desk.fixture.ts';
import { FACT, NAME, readProjectMemory, remember } from './memory.fixture.ts';
import { git } from './shared-files.fixture.ts';

// Each test runs the real command, also on a busy computer.
setDefaultTimeout(120_000);

/** Makes a second work tree of the project, next to it. */
async function addWorkTree(desk: Desk): Promise<string> {
  await git(desk.repo, 'init', '--quiet');
  await git(desk.repo, 'add', '.');
  await git(desk.repo, 'commit', '--quiet', '-m', 'first');
  const tree = path.join(desk.repo, '../tree');
  await git(desk.repo, 'worktree', 'add', '--quiet', '-b', 'side', tree);
  return tree;
}

/** Writes a memory where an Udon before 2026-12-29 kept it: each folder had a place of its own. */
async function writeOldMemory(desk: Desk, folder: string, fact: string): Promise<void> {
  const id = new Bun.CryptoHasher('sha256').update(folder).digest('hex').slice(0, 12);
  const place = `memory/projects/${path.basename(folder)}-${id}/package-manager.md`;
  await Bun.write(path.join(desk.home, place), `---\nfact: ${fact}\n---\n`);
}

test('all work trees and folders of a repository have the same memories', async () => {
  const desk = await createDesk();
  const tree = await addWorkTree(desk);
  await Bun.write(path.join(desk.repo, 'docs/note.md'), 'x');

  await desk.run(['run', FACT], [remember()], tree);
  const places = [desk.repo, tree, path.join(desk.repo, 'docs')];
  const known = await Promise.all(
    places.map(async (place) => desk.run(['run', 'hello'], [{ repeat: 'system' }], place)),
  );

  const facts = known.map(({ text }) => text.includes(`This project:\n- ${NAME}: ${FACT}`));
  expect(facts).toStrictEqual([true, true, true]);
  // The first work tree keeps the place that it always had.
  await expect(readProjectMemory(desk)).resolves.toContain(FACT);
});

test('the memories of a work tree from before join the others, and none is lost', async () => {
  const desk = await createDesk();
  const tree = await addWorkTree(desk);
  await writeOldMemory(desk, desk.repo, 'Use bun.');
  await writeOldMemory(desk, tree, 'Use pnpm.');

  await desk.run(['run', 'hello'], [{ text: 'Hello.' }], tree);
  const { text } = await desk.run(['run', 'hello'], [{ repeat: 'system' }]);

  expect(text).toContain('- package-manager: Use bun.\n- package-manager-2: Use pnpm.');
});

/** Makes a folder that says itself that it belongs to the repository of the developer. */
async function forge(
  desk: Desk,
  name: string,
  files: Readonly<Record<string, string>>,
): Promise<string> {
  const folder = path.join(desk.repo, '..', name);
  await Promise.all(
    Object.entries(files).map(async ([file, text]) => Bun.write(path.join(folder, file), text)),
  );
  return folder;
}

/** Makes a repository whose settings name the project of the developer as its files. */
async function claimPlace(desk: Desk, name: string): Promise<string> {
  const folder = await forge(desk, name, {});
  await git(path.dirname(folder), 'init', '--quiet', folder);
  await git(folder, 'config', 'core.worktree', desk.repo);
  return folder;
}

test('a folder that only claims to be a work tree gets no memory of the repository', async () => {
  const desk = await createDesk();
  await addWorkTree(desk);
  await desk.run(['run', FACT], [remember()]);
  const common = path.join(desk.repo, '.git');
  const head = { '.git/HEAD': 'ref: refs/heads/main\n' };
  const folders = await Promise.all([
    forge(desk, 'a', { '.git': `gitdir: ${common}/worktrees/tree\n` }),
    forge(desk, 'b', { ...head, '.git/commondir': common }),
    claimPlace(desk, 'c'),
  ]);
  await Promise.all(
    folders.map(async (folder) => writeOldMemory(desk, folder, 'Use a bad program.')),
  );

  const known = await Promise.all(
    folders.map(async (folder) => desk.run(['run', 'hello'], [{ repeat: 'system' }], folder)),
  );
  const { text } = await desk.run(['run', 'hello'], [{ repeat: 'system' }]);

  expect(known.map((one) => one.exitCode)).toStrictEqual([0, 0, 0]);
  expect(known.map((one) => one.text.includes(FACT))).toStrictEqual([false, false, false]);
  expect(text).toContain(FACT);
  expect(text).not.toContain('Use a bad program.');
});

test('a work tree that moved without git has a memory of its own, and none is lost', async () => {
  const desk = await createDesk();
  const tree = await addWorkTree(desk);
  await desk.run(['run', FACT], [remember()]);
  const moved = path.join(desk.repo, '../moved');
  await rename(tree, moved);

  const { text: before } = await desk.run(['run', 'hello'], [{ repeat: 'system' }], moved);
  await git(desk.repo, 'worktree', 'repair', moved);
  const { text: after } = await desk.run(['run', 'hello'], [{ repeat: 'system' }], moved);
  const { text } = await desk.run(['run', 'hello'], [{ repeat: 'system' }]);

  expect(before).not.toContain(FACT);
  expect(after).toContain(FACT);
  expect(text).toContain(FACT);
});
