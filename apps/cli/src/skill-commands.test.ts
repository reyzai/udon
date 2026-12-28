import { expect, setDefaultTimeout, test } from 'bun:test';
import { rm } from 'node:fs/promises';
import path from 'node:path';

import { createDesk } from './desk.fixture.ts';
import type { Desk } from './desk.fixture.ts';

// Each test starts the real command several times, also on a busy computer.
setDefaultTimeout(60_000);

async function writeSkill(desk: Desk, about: string): Promise<string> {
  await Bun.write(
    desk.file('work/broth/SKILL.md'),
    `---\nname: broth\ndescription: ${about}\n---\nRead more.md.\n`,
  );
  return path.join(desk.repo, 'work', 'broth');
}

/** All that the model knows at the start. */
async function readSystem(desk: Desk): Promise<string> {
  const { text } = await desk.run(['run', 'look'], [{ repeat: 'system' }]);
  return text;
}

test('the agent knows a skill that a program added, also when its first folder is gone', async () => {
  const desk = await createDesk();
  const folder = await writeSkill(desk, 'Cooks a clear broth');
  await Bun.write(desk.file('work/broth/more.md'), 'Slowly.');

  const added = await desk.tell(['skill', 'add', folder], '');
  await rm(folder, { recursive: true });
  const listed = await desk.tell(['skill', 'list', '--json'], '');
  const system = await readSystem(desk);
  const more = path.join(desk.home, 'pi/skills/broth/more.md');

  expect(added).toMatchObject({ exitCode: 0 });
  expect(JSON.parse(listed.shown)).toStrictEqual([
    { description: 'Cooks a clear broth', name: 'broth' },
  ]);
  expect(system).toContain('Cooks a clear broth');
  await expect(Bun.file(more).text()).resolves.toBe('Slowly.');
});

test('a newer skill takes the place of the old one, until the developer removes it', async () => {
  const desk = await createDesk();

  await desk.tell(['skill', 'add', await writeSkill(desk, 'The old broth')], '');
  await desk.tell(['skill', 'add', await writeSkill(desk, 'The new broth')], '');
  const listed = await desk.tell(['skill', 'list'], '');
  const removed = await desk.tell(['skill', 'remove', 'broth'], '');

  expect(listed.shown).toBe('broth  The new broth\n');
  expect(removed).toMatchObject({ exitCode: 0 });
  await expect(readSystem(desk)).resolves.not.toContain('broth');
});

test('refuses a folder without a skill, and a name that is no skill', async () => {
  const desk = await createDesk();
  await desk.tell(['skill', 'add', await writeSkill(desk, 'A broth')], '');

  const added = await desk.tell(['skill', 'add', desk.repo], '');
  const removed = await desk.tell(['skill', 'remove', '..'], '');
  const listed = await desk.tell(['skill', 'list'], '');

  expect(added).toMatchObject({ exitCode: 1 });
  expect(removed).toMatchObject({ exitCode: 1 });
  expect(listed.shown).toBe('broth  A broth\n');
});
