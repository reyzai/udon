import { expect, setDefaultTimeout, test } from 'bun:test';

import type { FakeStep } from '@udon/model-fake';

import { createDesk } from './desk.fixture.ts';

// Each test runs the real command, also on a busy computer.
setDefaultTimeout(120_000);

const PAINT = { args: { command: 'echo red > wall.txt' }, tool: 'bash' } as const;
const WRITE = { args: { content: 'red', path: 'wall.txt' }, tool: 'write' } as const;
const RESULTS = { repeat: 'results' } as const;

test.each<[string, string, boolean, string]>([
  ['runs what', '{"decision":"allow","reason":"Fine."}', true, 'no output'],
  ['stops what', '{"decision":"block","reason":"Red is bad."}', false, 'Red is bad.'],
])('udon run --mode auto %s the small model decides', async (...[, small, runs, said]) => {
  const desk = await createDesk();

  const { exitCode, text } = await desk.run(
    ['run', '--mode', 'auto', 'paint'],
    [PAINT, RESULTS, { small }],
  );

  expect(exitCode).toBe(0);
  expect(text).toContain(said);
  await expect(desk.file('wall.txt').exists()).resolves.toBe(runs);
});

test.each<[string, FakeStep]>([
  ['command', PAINT],
  ['new file', WRITE],
])('udon run --mode manual says no to a %s, and does not wait', async (...[, step]) => {
  const desk = await createDesk();

  const { exitCode, text } = await desk.run(['run', '--mode', 'manual', 'paint'], [step, RESULTS]);

  expect(exitCode).toBe(0);
  expect(text).toContain('nobody was there to answer');
  await expect(desk.file('wall.txt').exists()).resolves.toBeFalse();
});

test('udon run without a mode runs every step, as before', async () => {
  const desk = await createDesk();

  await desk.run(['run', 'paint'], [PAINT, RESULTS]);

  await expect(desk.file('wall.txt').text()).resolves.toBe('red\n');
});

test('udon resume --mode counts for the work that goes on', async () => {
  const desk = await createDesk();
  await desk.run(['run', 'hello'], [{ text: 'Hello.' }]);

  const { text } = await desk.run(['resume', '--mode', 'manual', 'paint'], [PAINT, RESULTS]);

  expect(text).toContain('nobody was there to answer');
  await expect(desk.file('wall.txt').exists()).resolves.toBeFalse();
});

test.each([
  [['run', '--mode', 'safe', 'paint'], 'Allowed choices are free, auto, manual'],
  // The screen has a mode of its own, and it keeps it for the next session.
  [['run', '--mode', 'auto'], 'need a message'],
  [['run', '--no-services'], 'need a message'],
  [['run', '--sandbox', 'in-place', '--allow-internet'], 'need a message'],
  [['run', '--sandbox', 'in-place', '--deny-host', 'git.invalid'], 'need a message'],
])('%p does not start', async (args, reason) => {
  const desk = await createDesk();

  const { exitCode, shown } = await desk.tell(args, '', [PAINT]);

  expect(exitCode).toBe(1);
  expect(shown).toContain(reason);
});
