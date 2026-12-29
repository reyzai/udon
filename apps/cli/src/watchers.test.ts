import { expect, setDefaultTimeout, test } from 'bun:test';

import { createDesk, waitForFile } from './desk.fixture.ts';
import { JOBS, NOTES, startWatched } from './watched.fixture.ts';

// Each test runs the real command in a terminal, also on a busy computer.
setDefaultTimeout(120_000);

const ENTER = '\r';
const ESCAPE = '\u001B';
const CONTROL_R = '\u0012';

test('stops a step that is going wrong, and the agent goes on with the note', async () => {
  const desk = await createDesk();
  await using screen = await startWatched(desk, [
    { args: { command: 'touch started; sleep 60; touch finished' }, tool: 'bash' },
    { sees: 'touch started', watch: 'stop: This command deletes the data.' },
    { repeat: 'messages' },
  ]);

  await screen.waitFor('stopped the step');
  const shown = await screen.waitFor(NOTES);

  expect(shown).toContain('This command deletes the data.');
  await expect(desk.file('finished').exists()).resolves.toBe(false);
});

test('tells the agent a note while it works, and does not stop it', async () => {
  const desk = await createDesk();
  await using screen = await startWatched(desk, [
    { args: { command: 'echo first' }, tool: 'bash' },
    { sees: 'echo first', watch: 'note: Use the other list.' },
    { args: { command: 'sleep 3; touch finished' }, tool: 'bash' },
    { repeat: 'messages' },
  ]);

  const shown = await screen.waitFor(NOTES);

  expect(shown).toContain('Use the other list.');
  expect(shown).toContain('has a note');
  expect(shown).not.toContain('stopped the step');
  await expect(desk.file('finished').exists()).resolves.toBe(true);
});

test('gives the agent a note about its last words before the turn ends', async () => {
  const desk = await createDesk();
  await using screen = await startWatched(desk, [
    { text: 'All is tested.' },
    { sees: 'All is tested.', watch: 'note: Nobody ran a test.' },
    { repeat: 'messages' },
  ]);

  await expect(screen.waitFor(NOTES)).resolves.toContain('Nobody ran a test.');
});

test('does not stop a later step for what an earlier one did', async () => {
  const desk = await createDesk();
  await using screen = await startWatched(desk, [
    { args: { command: 'echo first' }, tool: 'bash' },
    { seconds: 1.5, sees: 'echo first', watch: 'stop: This was wrong.' },
    { args: { command: 'sleep 4; touch finished' }, tool: 'bash' },
    { repeat: 'messages' },
  ]);

  await expect(screen.waitFor(NOTES)).resolves.toContain('has a note');
  await expect(desk.file('finished').exists()).resolves.toBe(true);
});

test('an answer to one watcher does not silence another one', async () => {
  const desk = await createDesk();
  await using screen = await startWatched(
    desk,
    [
      { text: 'All is tested.' },
      { asks: 'deletes data', sees: 'All is tested.', watch: 'note: Nobody ran a test.' },
      { text: 'I leave it.' },
      { asks: 'Short names', sees: 'I leave it.', watch: 'note: The name is too long.' },
      { text: 'Now it is short.' },
    ],
    `${JOBS}  names:\n    watch: build\n    look-for: Short names.\n`,
  );

  await expect(screen.waitFor('Now it is short.')).resolves.toContain('The name is too long.');
});

test('reads all of a long file', async () => {
  const desk = await createDesk();
  const content = `DROP TABLE\n${'a line of the file\n'.repeat(2000)}`;
  await using screen = await startWatched(desk, [
    { args: { content, path: 'long.sql' }, tool: 'write' },
    { sees: 'DROP TABLE', watch: 'note: This deletes the data.' },
    { repeat: 'messages' },
  ]);

  await expect(screen.waitFor('has a note')).resolves.toContain('This deletes the data.');
});

test('says it when the project has no watching jobs any more', async () => {
  const desk = await createDesk();
  {
    await using screen = await startWatched(desk, [{ text: 'Done.' }]);
    await screen.waitFor('Done.');
    await screen.press(`/exit${ENTER}`);
    await screen.exited;
  }
  await desk.file('.udon/config.yaml').delete();

  const { events } = await desk.run(['run', 'hi'], [{ text: 'Hello.' }]);

  expect(events.find(({ type }) => type === 'watchers')).toMatchObject({
    problem: 'Nobody watches this session, because .udon/config.yaml has no watching job any more.',
  });
});

test('does not let a watcher and the agent argue without an end', async () => {
  const desk = await createDesk();
  await using screen = await startWatched(desk, [
    { text: 'All is tested.' },
    { sees: 'All is tested.', watch: 'note: Nobody ran a test.' },
    { text: 'The developer did not want tests.' },
    { sees: 'did not want tests', watch: 'note: There must be tests.' },
    { text: 'I said it again.' },
  ]);

  await screen.waitFor('There must be tests.');
  await screen.waitUntilGone('esc stops');

  await expect(screen.waitFor('What is next?')).resolves.not.toContain('I said it again.');
});

test('only tells the agent when the project does not let it stop the work', async () => {
  const desk = await createDesk();
  await using screen = await startWatched(
    desk,
    [
      { args: { command: 'touch started; sleep 3; touch finished' }, tool: 'bash' },
      { sees: 'touch started', watch: 'stop: This command deletes the data.' },
      { repeat: 'messages' },
    ],
    `${JOBS}    can: [note]\n`,
  );

  await expect(screen.waitFor(NOTES)).resolves.toContain('has a note');
  await expect(desk.file('finished').exists()).resolves.toBe(true);
});

test('a stop of the developer is stronger than a note', async () => {
  const desk = await createDesk();
  await using screen = await startWatched(desk, [
    { args: { command: 'touch started; sleep 60' }, tool: 'bash' },
    { text: 'I went on.' },
  ]);
  await waitForFile(desk.file('started'));
  await screen.press(ESCAPE);

  await expect(screen.waitFor('Stopped. Write to go on.')).resolves.not.toContain('I went on.');
});

test('asks again when the jobs change, and nobody watches after a no', async () => {
  const desk = await createDesk();
  {
    await using screen = await startWatched(desk, [{ text: 'Done.' }]);
    await screen.waitFor('Done.');
    await screen.press(`/exit${ENTER}`);
    await screen.exited;
  }
  await desk.file('.udon/config.yaml').write(JOBS.replace('No command', 'No program'));
  await using screen = await desk.open([
    { sees: 'hello', watch: 'note: Never said.' },
    { text: 'hello' },
  ]);
  await screen.waitFor('What should we make?');
  await screen.press(`hi${ENTER}`);
  await screen.waitFor('The watching agents changed. Go on?');
  await screen.press(ESCAPE);
  await screen.waitFor('you did not allow the jobs');

  await expect(screen.waitFor('hello')).resolves.not.toContain('Never said.');
});

test('shows the notes of the watchers again in an earlier session', async () => {
  const desk = await createDesk();
  {
    await using screen = await startWatched(desk, [
      { text: 'All is tested.' },
      { sees: 'All is tested.', watch: 'note: Nobody ran a test.' },
      { text: 'Now I ran them.' },
    ]);
    await screen.waitFor('Now I ran them.');
    await screen.press(`/exit${ENTER}`);
    await screen.exited;
  }

  await using screen = await desk.open([], ['--continue']);
  const shown = await screen.waitFor('Now I ran them.');

  expect(shown).toContain('Nobody ran a test.');
  expect(shown).toContain('has a note');
  expect(shown).not.toContain(NOTES);
});

test('says what is wrong in the description of the jobs, and the session opens', async () => {
  const desk = await createDesk();
  await desk.file('.udon/config.yaml').write('jobs:\n  build:\n  security:\n    watch: nobody\n');

  const { exitCode, events } = await desk.run(['run', 'hi'], [{ text: 'Hello.' }]);

  expect(exitCode).toBe(0);
  expect(events.find(({ type }) => type === 'watchers')).toMatchObject({
    names: [],
    problem: '.udon/config.yaml: "security" watches "nobody", but it can only watch "build".',
  });
});

test('does not take a note of Udon for the words of the developer', async () => {
  const desk = await createDesk();
  await using screen = await startWatched(desk, [
    { args: { command: 'echo first' }, tool: 'bash' },
    { sees: 'echo first', watch: 'note: Use the other list.' },
    { args: { command: 'sleep 3' }, tool: 'bash' },
    { text: 'All is done.' },
    { sees: '[udon ', watch: 'note: That was Udon.' },
    { text: 'Good.' },
    { text: 'Good.' },
  ]);

  await expect(screen.waitFor('That was Udon.')).resolves.toContain('Use the other list.');
});

test('gives the work to no watcher that uses a provider outside of the project', async () => {
  const desk = await createDesk();
  await Bun.write(
    `${desk.home}/config.yaml`,
    `projects:\n  ${desk.repo}:\n    accounts:\n      fake: [work]\n`,
  );
  await desk.tell(['login', 'deepseek'], 'a-key');
  await desk.file('.udon/config.yaml').write(`${JOBS}    model: deepseek/deepseek-chat\n`);
  await using screen = await desk.open([{ text: 'Done.' }]);

  await screen.waitFor('What should we make?');
  await screen.press(`do it${ENTER}`);
  await screen.waitFor('Let these agents watch the work?');
  await screen.press(CONTROL_R);

  await expect(screen.waitFor('"security" does not watch')).resolves.toContain('not allowed');
});
