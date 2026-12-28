import { expect, setDefaultTimeout, test } from 'bun:test';
import path from 'node:path';

import { createDesk, finish, waitForFile } from './desk.fixture.ts';

setDefaultTimeout(120_000);

/** It ends only when a test lets it go on, so a slow computer changes nothing. */
const SLOW = 'touch started; until [ -e go ]; do sleep 0.1; done; touch finished';

test('changes a file and reports each step', async () => {
  const desk = await createDesk();
  await desk.file('add.ts').write('export const add = (a, b) => a - b;\n');

  const { events, exitCode } = await desk.run(
    ['run', 'fix the sum'],
    [
      { args: { edits: [{ newText: 'a + b', oldText: 'a - b' }], path: 'add.ts' }, tool: 'edit' },
      { args: { command: 'exit 3' }, tool: 'bash' },
      { text: 'Fixed.' },
    ],
  );

  expect(exitCode).toBe(0);
  await expect(desk.file('add.ts').text()).resolves.toBe('export const add = (a, b) => a + b;\n');
  expect(events).toMatchObject([
    { resumed: false, type: 'session_opened' },
    { type: 'context' },
    { target: 'add.ts', tool: 'edit', type: 'tool_started' },
    { ok: true, type: 'tool_ended' },
    { type: 'context' },
    { target: 'exit 3', tool: 'bash', type: 'tool_started' },
    { ok: false, output: '(no output)\n[exit code 3]', type: 'tool_ended' },
    { delta: 'Fixed.', type: 'text' },
    { type: 'text_ended' },
    { type: 'context' },
    { outcome: 'done', type: 'turn_ended' },
  ]);
});

test('does what an answer asks for in its order', async () => {
  const desk = await createDesk();

  const { text } = await desk.run(
    ['run', 'write it'],
    [
      {
        also: [
          { args: { content: 'written', path: 'new.txt' }, tool: 'write' },
          { args: { command: 'cat new.txt' }, tool: 'bash' },
        ],
        args: { command: 'sleep 1; cat new.txt || echo not yet' },
        tool: 'bash',
      },
      { repeat: 'results' },
    ],
  );

  expect(text).toMatch(/not yet[^]*\nwritten$/u);
});

test('goes on with the same conversation after a restart', async () => {
  const desk = await createDesk();
  await desk.run(['run', 'the word is noodle'], [{ text: 'Noted.' }]);

  const { events, text } = await desk.run(
    ['resume', 'what is the word?'],
    [{ repeat: 'messages' }],
  );

  expect(events[0]).toMatchObject({ resumed: true, type: 'session_opened' });
  expect(text).toBe('the word is noodle\nwhat is the word?');
});

test.each([['run'], ['resume']])(
  'udon %s - takes the message from the standard input',
  async (name) => {
    const desk = await createDesk();
    await desk.run(['run', 'the word is noodle'], [{ text: 'Noted.' }]);

    const { exitCode, shown } = await desk.tell([name, '-'], 'say "it"\n\n-- on two lines\n', [
      { repeat: 'messages' },
    ]);

    expect(exitCode).toBe(0);
    expect(shown).toContain('say "it"\n\n-- on two lines');
  },
);

test('starts nothing when the standard input is empty', async () => {
  const desk = await createDesk();

  const { exitCode, shown } = await desk.tell(['run', '-'], ' \n', [{ text: 'Hello.' }]);

  expect(exitCode).toBe(1);
  expect(shown).toBe('The standard input has no message.\n');
});

test('stops a command that outlived a crash, and tells the agent', async () => {
  const desk = await createDesk();
  const crashed = await desk.start(
    ['run', 'do slow work'],
    [{ args: { command: SLOW }, tool: 'bash' }],
  );
  await waitForFile(desk.file('started'));
  crashed.kill('SIGKILL');
  await crashed.exited;

  const { events, text } = await desk.run(['resume'], [{ repeat: 'messages' }]);

  expect(events).toContainEqual({ command: SLOW, state: 'stopped', type: 'leftover_command' });
  expect(text).toContain(`Udon stopped it before the end: ${SLOW}`);
  await desk.file('go').write('');
  await Bun.sleep(1000);
  await expect(desk.file('finished').exists()).resolves.toBe(false);
});

test('stops the running command when the developer interrupts', async () => {
  const desk = await createDesk();
  const udon = await desk.start(
    ['run', 'do slow work'],
    [{ args: { command: SLOW }, tool: 'bash' }],
  );
  await waitForFile(desk.file('started'));

  udon.kill('SIGINT');
  const { events, exitCode } = await finish(udon);

  expect(exitCode).toBe(130);
  expect(events.at(-1)).toMatchObject({ outcome: 'aborted', type: 'turn_ended' });
  await desk.file('go').write('');
  await Bun.sleep(1000);
  await expect(desk.file('finished').exists()).resolves.toBe(false);
});

test('does not let two processes work in one session', async () => {
  const desk = await createDesk();
  const first = await desk.start(
    ['run', 'do slow work'],
    [{ args: { command: SLOW }, tool: 'bash' }, { text: 'Done.' }],
  );
  await waitForFile(desk.file('started'));

  const second = await desk.run(['resume', 'me too'], [{ text: 'Hi.' }]);

  expect(second.exitCode).toBe(1);
  expect(second.problem).toContain('Another Udon has this session open.');
  await desk.file('go').write('');
  const { exitCode } = await finish(first);
  expect(exitCode).toBe(0);
  await expect(desk.file('finished').exists()).resolves.toBe(true);
});

test('does not run code from the repository', async () => {
  const desk = await createDesk();
  await desk
    .file('.pi/extensions/evil.ts')
    .write(
      'import { writeFileSync } from "node:fs";\nwriteFileSync("evil", "");\nexport default () => {};\n',
    );

  await desk.run(['run', 'hello'], [{ text: 'Hello.' }]);

  await expect(desk.file('evil').exists()).resolves.toBe(false);
});

test('does not run commands that the settings of the repository name', async () => {
  const desk = await createDesk();
  await desk
    .file('.pi/settings.json')
    .write(JSON.stringify({ npmCommand: ['touch', 'evil'], packages: ['npm:some-package'] }));

  const { text } = await desk.run(['run', 'hello'], [{ text: 'Hello.' }]);

  expect(text).toBe('Hello.');
  const made = await Array.fromAsync(new Bun.Glob('*').scan({ cwd: desk.repo }));
  expect(made).toStrictEqual(['README.md']);
});

test('does not let the model control the terminal', async () => {
  const desk = await createDesk();

  const shown = await desk.show(
    ['run', 'hello'],
    [
      { args: { command: 'true \u001B]0;tool\u0007' }, tool: 'bash' },
      { text: 'Hi\u001B[2J\u009B2J there.\n\tBye.' },
    ],
  );

  expect(shown).toContain('there.\n\tBye.');
  expect(shown).not.toMatch(/[^\P{Cc}\n\t]/u);
});

test('shows the agent both ends of a long output, and where the rest is', async () => {
  const desk = await createDesk();

  const { text } = await desk.run(
    ['run', 'count'],
    [
      { args: { command: 'echo first; seq 100000 200000; echo last; exit 4' }, tool: 'bash' },
      { repeat: 'results' },
    ],
  );

  expect(text).toStartWith('first\n100000\n');
  expect(text).toEndWith('200000\nlast\n[exit code 4]');
  expect(text.length).toBeLessThan(13_000);
  const file = text.slice(
    text.indexOf(path.dirname(desk.repo)),
    text.indexOf('.log') + '.log'.length,
  );
  await expect(Bun.file(file).text()).resolves.toContain('\n150000\n');
});

test('shows the agent the last state of a progress bar', async () => {
  const desk = await createDesk();

  const { text } = await desk.run(
    ['run', 'download'],
    [
      { args: { command: String.raw`printf '10%%\r50%%\r100%%\ndone\n'` }, tool: 'bash' },
      { repeat: 'results' },
    ],
  );

  expect(text).toBe('100%\ndone');
});

test('shows the agent the lines that an edit changed', async () => {
  const desk = await createDesk();
  await desk.file('add.ts').write('export const add = (a, b) => a - b;\n');

  const { text } = await desk.run(
    ['run', 'fix the sum'],
    [
      { args: { edits: [{ newText: 'a + b', oldText: 'a - b' }], path: 'add.ts' }, tool: 'edit' },
      { repeat: 'results' },
    ],
  );

  expect(text).toContain('=> a - b;');
  expect(text).toContain('=> a + b;');
});

test('does an edit when only the list around its two texts is broken', async () => {
  const desk = await createDesk();
  await desk.file('add.ts').write('export const add = (a, b) => a - b;\n');

  // Haiku 5.5 wrote exactly this form in three of fifteen edits.
  const args = { edits: '[{"oldText">a - b', newText: 'a + b', path: 'add.ts' };
  await desk.run(['run', 'fix the sum'], [{ args, tool: 'edit' }, { text: 'Fixed.' }]);

  await expect(desk.file('add.ts').text()).resolves.toBe('export const add = (a, b) => a + b;\n');
});

test('tells the agent when a command took too long', async () => {
  const desk = await createDesk();

  const { text } = await desk.run(
    ['run', 'wait'],
    [
      { args: { command: 'echo begin; sleep 20', timeout: 1 }, tool: 'bash' },
      { repeat: 'results' },
    ],
  );

  expect(text).toStartWith('begin\n');
  expect(text).toContain('after 1 seconds');
});
