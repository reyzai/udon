import { expect, setDefaultTimeout, test } from 'bun:test';

import { createDesk } from './desk.fixture.ts';
import type { UdonScreen } from './terminal.fixture.ts';

// Each test runs the real command in a terminal, also on a busy computer.
setDefaultTimeout(120_000);

const ENTER = '\r';
const ESCAPE = '\u001B';
const BACKSPACE = '\u007F';
const CONTROL_C = '\u0003';
const LONG = { args: { command: 'sleep 20' }, tool: 'bash' } as const;
const SLOW = { args: { command: 'sleep 2' }, tool: 'bash' } as const;

test('works on a task in the chat, and opens the details of a failure', async () => {
  const desk = await createDesk();
  await desk.file('add.ts').write('export const add = (a, b) => a - b;\n');
  await using screen = await desk.open([
    { args: { edits: [{ newText: 'a + b', oldText: 'a - b' }], path: 'add.ts' }, tool: 'edit' },
    { args: { command: 'echo the reason; exit 3' }, tool: 'bash' },
    { text: 'The **sum** is right now.' },
  ]);
  await screen.waitFor('What should we make?');

  await screen.press('fix the sum');
  await screen.press(ENTER);
  const shown = await screen.waitFor('The sum is right now.');
  // Before the end of the turn, Ctrl+C only stops the work.
  await screen.waitFor('What is next?');
  await screen.press(CONTROL_C);

  expect(shown).toMatch(/changed add\.ts\s+\+1 -1/u);
  expect(shown).toMatch(/exit code 3\s+the reason/u);
  await expect(desk.file('add.ts').text()).resolves.toContain('a + b');
  await expect(screen.exited).resolves.toBe(0);
});

test('gives a message to the agent while it works', async () => {
  const desk = await createDesk();
  await using screen = await desk.open([SLOW, { repeat: 'messages' }]);
  await screen.waitFor('What should we make?');

  await screen.press(`start${ENTER}`);
  await screen.waitFor('runs sleep 2');
  await screen.press(`and one more thing${ENTER}`);
  await screen.waitFor('waits, Udon reads it');
  await screen.waitUntilGone('esc stops');
  const shown = await screen.waitFor('What is next?');

  // Once as the message, and once in the answer that repeats what the agent got.
  expect(shown.split('and one more thing')).toHaveLength(3);
});

test('answers a message while the work goes on, and tells the agent what it said', async () => {
  const desk = await createDesk();
  await using screen = await desk.open([
    SLOW,
    { small: 'I am still at the first command.' },
    { repeat: 'messages' },
  ]);
  await screen.waitFor('What should we make?');
  await screen.press(`start${ENTER}`);
  await screen.waitFor('runs sleep 2');

  await screen.press(`how is it going?${ENTER}`);
  const during = await screen.waitFor('I am still at the first command.');
  const after = await screen.waitFor('What is next?');
  await screen.press(`/sessions${ENTER}`);
  // The title comes before the rows, and enter needs a row.
  await screen.waitFor('this one');
  await screen.press(ENTER);
  await screen.waitUntilGone('Sessions');
  const again = await screen.waitFor('I am still at the first command.', 2);

  expect(during).toContain('runs sleep 2');
  // Once under the message, and once in the answer that repeats what the agent got.
  expect(after.split('I am still at the first command.')).toHaveLength(3);
  expect(again.split('I am still at the first command.')).toHaveLength(3);
});

test('never cuts an answer in two when a message arrives', async () => {
  const desk = await createDesk();
  const sentence = 'The parser reads one line, then it makes one event, and then it goes on.';
  await using screen = await desk.open([
    { text: sentence, tokensPerSecond: 10 },
    { text: 'Yes, it is fast.' },
  ]);
  await screen.waitFor('What should we make?');
  await screen.press(`how does it work?${ENTER}`);
  await screen.waitFor('The parser');

  await screen.press(`is it fast?${ENTER}`);
  await screen.waitFor('waits, Udon reads it');
  const shown = await screen.waitFor('Yes, it is fast.');

  expect(shown.indexOf('is it fast?')).toBeGreaterThan(shown.indexOf(sentence));
  expect(shown).toContain(sentence);
});

test('reads a waiting message at once after Esc, and stops for good after the next Esc', async () => {
  const desk = await createDesk();
  await using screen = await desk.open([
    LONG,
    { args: { command: 'sleep 21' }, tool: 'bash' },
    { text: 'Never said.' },
  ]);
  await screen.waitFor('What should we make?');
  await screen.press(`start${ENTER}`);
  await screen.waitFor('runs sleep 20');
  await screen.press(`do this first${ENTER}`);
  await screen.waitFor('esc reads your message now');

  await screen.press(ESCAPE);
  const next = await screen.waitFor('runs sleep 21');
  await screen.press(ESCAPE);
  const end = await screen.waitFor('Stopped. Write to go on.');

  expect(next).toContain('sleep 20  stopped');
  expect(next).not.toContain('Write to go on');
  expect(end).not.toContain('Never said.');
});

test('gives a waiting message back after Ctrl+C', async () => {
  const desk = await createDesk();
  await using screen = await desk.open([LONG, { repeat: 'messages' }]);
  await screen.waitFor('What should we make?');
  await screen.press(`start${ENTER}`);
  await screen.waitFor('runs sleep 20');
  await screen.press(`do this first${ENTER}`);
  await screen.waitFor('waits, Udon reads it');

  await screen.press(CONTROL_C);
  await screen.waitFor('Stopped. Write to go on.');
  await screen.waitFor('enter sends');
  await screen.press(ENTER);
  // Once as the message, and once in the answer that repeats what the agent got.
  await screen.waitFor('do this first', 2);
  const shown = await screen.waitFor('What is next?');

  expect(shown.split('do this first')).toHaveLength(3);
});

test('suggests the next message, and sends it only when the developer does', async () => {
  const desk = await createDesk();
  await using screen = await desk.open([
    { text: 'The parser is ready.' },
    { small: '<next>now write the tests</next>' },
    { repeat: 'messages' },
  ]);
  await screen.waitFor('What should we make?');
  await screen.press(`write a parser${ENTER}`);
  await screen.waitFor('now write the tests');
  await screen.press('x');
  await screen.waitUntilGone('now write the tests');
  await screen.press(BACKSPACE);
  await screen.waitFor('tab writes it');

  await screen.press('\t');
  await screen.waitFor('enter sends');
  await screen.press(` too${ENTER}`);
  await screen.waitUntilGone('enter sends');
  const shown = await screen.waitFor('What is next?');

  // Once as the message, and once in the answer that repeats what the agent got.
  expect(shown.split('now write the tests too')).toHaveLength(3);
});

test('stops with Esc, and goes on in the same session after a restart', async () => {
  const desk = await createDesk();
  {
    await using screen = await desk.open([{ args: { command: 'sleep 20' }, tool: 'bash' }]);
    await screen.waitFor('What should we make?');
    await screen.press(`the word is noodle${ENTER}`);
    await screen.waitFor('runs sleep 20');
    await screen.press(ESCAPE);
    await screen.waitFor('Stopped. Write to go on.');
  }

  await using screen = await desk.open([{ repeat: 'messages' }]);
  await screen.waitFor('What should we make?');
  await screen.press(`/sessions${ENTER}`);
  await screen.waitFor('Sessions');
  await screen.waitFor('the word is noodle');
  await screen.press(ENTER);
  await screen.waitFor('sleep 20  stopped');
  await screen.press(`what is the word?${ENTER}`);

  const shown = await screen.waitFor('What is next?');
  expect(shown).toContain('the word is noodle');
});

test('shows a theme at once, and brings the old one back after Esc', async () => {
  const desk = await createDesk();
  await using screen = await desk.open([]);
  await screen.waitFor('What should we make?');
  const before = screen.readGround();

  await searchTheme(screen, 'rose pine dawn');
  const tried = screen.readGround();
  await screen.press(ESCAPE);
  await screen.waitUntilGone('Themes');

  expect(tried).not.toBe(before);
  expect(screen.readGround()).toBe(before);
});

test('keeps a theme for the next start after Enter', async () => {
  const desk = await createDesk();
  let kept: string;
  {
    await using screen = await desk.open([]);
    await screen.waitFor('What should we make?');
    await searchTheme(screen, 'rose pine dawn');
    kept = screen.readGround();
    await screen.press(ENTER);
    await screen.waitUntilGone('Themes');
  }

  await using screen = await desk.open([]);
  await screen.waitFor('What should we make?');

  expect(screen.readGround()).toBe(kept);
});

async function searchTheme(screen: UdonScreen, name: string): Promise<void> {
  await screen.press(`/theme${ENTER}`);
  await screen.waitFor('Kanagawa Wave');
  await screen.press(name);
  await screen.waitUntilGone('Kanagawa Wave');
}

test('connects a provider with a key that never appears', async () => {
  const desk = await createDesk();
  await using screen = await desk.open([]);
  await screen.waitFor('What should we make?');

  await screen.press(`/model${ENTER}`);
  await screen.waitFor('in use');
  await screen.press('deepseek');
  await screen.waitUntilGone('Groq');
  await screen.press(ENTER);
  await screen.waitFor('API key');
  await screen.press('my-secret-key');
  await screen.waitFor('•••••••••••••');
  await screen.press(ENTER);
  const shown = await screen.waitFor('DeepSeek V');

  expect(shown).toContain('Models');
  expect(screen.readOutput()).not.toContain('my-secret-key');
});

test('goes back to the models after a sign-in that did not work', async () => {
  const desk = await createDesk();
  await using screen = await desk.open([]);
  await screen.waitFor('What should we make?');

  await screen.press(`/model${ENTER}`);
  await screen.waitFor('Connect an account');
  await screen.press('DeepSeek');
  await screen.press(ENTER);
  await screen.waitFor('Enter DeepSeek API key');
  await screen.press(ENTER);
  await screen.waitFor('The key is empty. Nothing changed.');
  await screen.press(ESCAPE);

  await expect(screen.waitFor('Connect an account')).resolves.toContain('Models');
});

test('shows the models of a plugin each time that the list opens', async () => {
  const desk = await createDesk();
  await using screen = await desk.open([]);
  await screen.waitFor('What should we make?');

  await screen.press(`/model${ENTER}`);
  const first = await screen.waitFor('Connect an account');
  await screen.press(ESCAPE);
  await screen.waitUntilGone('Connect an account');
  await screen.press(`/model${ENTER}`);
  const second = await screen.waitFor('Connect an account');

  expect(first).toContain('Claude subscription');
  expect(second).toContain('Claude subscription');
});
