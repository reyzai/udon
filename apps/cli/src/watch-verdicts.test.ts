import { expect, setDefaultTimeout, test } from 'bun:test';
import path from 'node:path';

import { createDesk } from './desk.fixture.ts';
import { NOTES, startWatched } from './watched.fixture.ts';

// Each test runs the real command in a terminal, also on a busy computer.
setDefaultTimeout(120_000);

test('reads a part again when the model of the watcher failed once', async () => {
  const desk = await createDesk();
  await using screen = await startWatched(desk, [
    { text: 'All is tested.' },
    { sees: 'All is tested.', watch: null },
    { sees: 'All is tested.', watch: 'note: Nobody ran a test.' },
    { repeat: 'messages' },
  ]);

  await expect(screen.waitFor(NOTES)).resolves.toContain('Nobody ran a test.');
});

test('says why a watcher has not checked the work when its model fails', async () => {
  const desk = await createDesk();
  await using screen = await startWatched(desk, [
    { text: 'All is tested.' },
    { sees: 'All is tested.', watch: null },
    { sees: 'All is tested.', watch: null },
  ]);

  await expect(screen.waitFor('has not checked the last part')).resolves.toContain('security');
  await expect(screen.waitFor('No quota.')).resolves.toContain('system');
});

test('says it when the answers of a watcher have no verdict', async () => {
  const desk = await createDesk();
  const watch = 'check: The agent ran no test, and this is not ok';
  await using screen = await startWatched(desk, [
    { text: 'All is tested.' },
    { sees: 'All is tested.', watch },
    { sees: 'All is tested.', watch },
  ]);

  await expect(screen.waitFor('has not checked the last part')).resolves.toContain('security');
  await expect(screen.waitFor('has no verdict')).resolves.toContain('system');
});

test('reads a verdict on the line of the check', async () => {
  const desk = await createDesk();
  const fine = 'check: The command only prints a word. ok';
  await using screen = await startWatched(desk, [
    { args: { command: 'echo first' }, tool: 'bash' },
    { sees: 'echo first', watch: fine },
    { sees: 'echo first', watch: fine },
    { args: { command: 'sleep 3' }, tool: 'bash' },
    { text: 'All is tested.' },
    { sees: 'All is tested.', watch: 'check: No test ran. note: Nobody ran a test.' },
    { repeat: 'messages' },
  ]);

  const shown = await screen.waitFor(NOTES);

  expect(shown).toContain('Nobody ran a test.');
  expect(shown).not.toContain('has not checked the last part');
});

test('names a watcher that still reads after the wait of the developer, and shows its note later', async () => {
  const desk = await createDesk();
  await Bun.write(path.join(desk.home, 'config.yaml'), 'watch-wait: 1\n');
  await using screen = await startWatched(desk, [
    { text: 'All is tested.' },
    { seconds: 6, sees: 'All is tested.', watch: 'note: Nobody ran a test.' },
  ]);

  await screen.waitFor('still read its last part: security');

  await expect(screen.waitFor('Nobody ran a test.')).resolves.toContain('has a note');
});
