import { expect, setDefaultTimeout, test } from 'bun:test';
import path from 'node:path';

import type { FakeStep } from '@udon/model-fake';

import { createDesk } from './desk.fixture.ts';
import type { Desk } from './desk.fixture.ts';

// Each test runs the real command in a terminal, also on a busy computer.
setDefaultTimeout(120_000);

const ENTER = '\r';
const ESCAPE = '\u001B';
const CONTROL_N = '\u000E';
const TITLE = 'Two imports of one file count each payment twice.';
const NOTE = {
  kind: 'fact',
  points: ['The import compares nothing.', 'Import each file only once.'],
  proof: 'echo imports the file',
  title: TITLE,
  weight: 'high',
} as const;
const WORK: readonly FakeStep[] = [
  { args: { command: 'echo imports the file' }, tool: 'bash' },
  { args: { command: 'echo two' }, tool: 'bash' },
  { args: { command: 'echo three' }, tool: 'bash' },
  { text: 'The import is ready.' },
];

function note(change: object = {}): FakeStep {
  return { aside: JSON.stringify({ ...NOTE, ...change }) };
}

/** Runs one job, and waits for the suggestion that comes after it. */
async function work(desk: Desk, more: readonly FakeStep[]): ReturnType<Desk['open']> {
  const screen = await desk.open([...WORK, ...more]);
  await screen.waitFor('What should we make?');
  await screen.press(`write an import${ENTER}`);
  await screen.waitFor('The import is ready.');
  return screen;
}

test('tells what the agent did not say, and gives it to the agent only on demand', async () => {
  const desk = await createDesk();
  await using screen = await work(desk, [note(), { repeat: 'messages' }]);
  await screen.waitFor(TITLE);

  await screen.press(CONTROL_N);
  const opened = await screen.waitFor('Import each file only once.');
  await screen.press(ENTER);
  await screen.waitFor('enter sends');
  await screen.press(`fix it${ENTER}`);
  await screen.waitFor('fix it', 2);
  // The line above the message box goes with the next tick of the screen.
  const answered = await screen.waitUntilGone('ctrl+n reads it');

  expect(opened).toContain('echo imports the file');
  // Once in the message, and once in the answer that repeats what the agent got.
  expect(answered.split('A side agent looked at your work.')).toHaveLength(3);
});

test('does not tell a note without proof, or one that can wait', async () => {
  const desk = await createDesk();
  await using screen = await work(desk, [
    note({ proof: 'a line that is nowhere', title: 'Invented.' }),
    ...WORK,
    note({ title: 'Small.', weight: 'low' }),
    ...WORK,
    note(),
  ]);
  await screen.waitFor('What is next?');
  await screen.press(`again${ENTER}`);
  await screen.waitFor('The import is ready.', 2);
  await screen.waitFor('What is next?');
  await screen.press(`and again${ENTER}`);

  const shown = await screen.waitFor(TITLE);

  expect(shown).not.toContain('Invented.');
  expect(shown).not.toContain('Small.');
});

test('keeps a note until the developer reads it, and does not tell it again', async () => {
  const desk = await createDesk();
  {
    await using screen = await work(desk, [note()]);
    await screen.waitFor(TITLE);
    await screen.press(`/exit${ENTER}`);
    await screen.exited;
  }
  {
    await using screen = await desk.open([], ['--continue']);
    await screen.waitFor(TITLE);
    await screen.press(CONTROL_N);
    await screen.waitFor('enter tells the agent');
    await screen.press(ESCAPE);
    await screen.waitUntilGone(TITLE);
  }

  await using screen = await work(desk, [note(), ...WORK, note({ title: 'Something else.' })]);
  await screen.waitFor('What is next?');
  await screen.press(`again${ENTER}`);

  await expect(screen.waitFor('Something else.')).resolves.not.toContain(TITLE);
});

test('tells a note while the agent still works on a long job', async () => {
  const desk = await createDesk();
  const steps = Array.from({ length: 10 }, () => ({
    args: { command: 'echo imports the file' },
    tool: 'bash',
  }));
  await using screen = await desk.open([
    ...steps,
    { args: { command: 'sleep 20' }, tool: 'bash' },
    note(),
  ]);
  await screen.waitFor('What should we make?');
  await screen.press(`write an import${ENTER}`);

  await expect(screen.waitFor(TITLE)).resolves.toContain('esc stops');
});

test('takes a note away when the developer goes on without it', async () => {
  const desk = await createDesk();
  await using screen = await work(desk, [note(), { text: 'First.' }, { text: 'Second.' }]);
  await screen.waitFor(TITLE);

  await screen.press(`one${ENTER}`);
  const after = await screen.waitFor('First.');
  await screen.waitFor('What is next?');
  await screen.press(`two${ENTER}`);
  await screen.waitFor('Second.');
  await screen.waitUntilGone(TITLE);
  const end = await screen.waitFor('What is next?');

  expect(after).toContain(TITLE);
  expect(end).not.toContain(TITLE);
});

test('looks at nothing when the developer turned it off', async () => {
  const desk = await createDesk();
  await Bun.write(path.join(desk.home, 'config.yaml'), 'side-notes: false\n');
  await using screen = await work(desk, [note(), { small: '<next>run it</next>' }]);

  await expect(screen.waitFor('run it')).resolves.not.toContain(TITLE);
});
