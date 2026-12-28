import { expect, setDefaultTimeout, test } from 'bun:test';

import type { FakeStep } from '@udon/model-fake';

import { createDesk } from './desk.fixture.ts';
import type { Desk } from './desk.fixture.ts';

// Each test runs the real command in a terminal, also on a busy computer.
setDefaultTimeout(120_000);

const ENTER = '\r';
const ESCAPE = '\u001B';
const RIGHT = '\u001B[C';

function decide(change: object = {}): FakeStep {
  const args = {
    otherWays: ['stop at the first error'],
    reason: 'One bad line must not stop the import.',
    title: 'Bad lines are left out',
    way: 'leave out bad lines',
    ...change,
  };
  return { args, tool: 'decision' };
}

const WRITE: FakeStep = {
  args: { content: 'skip = true\n', decisions: ['D1'], path: 'import.toml' },
  tool: 'write',
};
const DONE: FakeStep = { text: 'The import is ready.' };

async function work(desk: Desk, steps: readonly FakeStep[]): ReturnType<Desk['open']> {
  const screen = await desk.open(steps);
  await screen.waitFor('What should we make?');
  await screen.press(`write an import${ENTER}`);
  await screen.waitFor('The import is ready.');
  return screen;
}

async function openList(screen: Awaited<ReturnType<Desk['open']>>): Promise<string> {
  await screen.press(`/decisions${ENTER}`);
  return screen.waitFor('esc back');
}

test('shows each decision with what it stands on, and believes no quote that is not there', async () => {
  const desk = await createDesk();
  await using screen = await work(desk, [
    decide(),
    decide({ quote: { file: 'README.md', text: '# A project' }, title: 'It has a title' }),
    // Some models write the quote as the text of an object.
    decide({ quote: '{"file":"README.md","text":"# A project"}', title: 'It has a text' }),
    decide({ quote: { file: 'README.md', text: 'Import each file' }, title: 'It invents a rule' }),
    decide({ title: 'It has a result' }),
    WRITE,
    { args: { command: 'export A=1; cd . && test -f import.toml', tries: ['D5'] }, tool: 'bash' },
    DONE,
  ]);

  const chat = await screen.waitFor('5 decisions without you');
  const list = await openList(screen);

  expect(chat).toMatch(/Bad lines are left out +a guess/u);
  expect(chat).toMatch(/It has a title +a file says it[^+]*It has a text +a file says it/u);
  expect(chat).toMatch(/It invents a rule +a guess/u);
  expect(list).toContain('+1 skip = true');
  expect(list).toContain('tried with: test -f import.toml');
});

test('takes a result back when the file changes after it', async () => {
  const desk = await createDesk();
  await using screen = await work(desk, [
    decide(),
    WRITE,
    { args: { command: 'true', tries: ['D1'] }, tool: 'bash' },
    { args: { command: 'false', tries: ['D1'] }, tool: 'bash' },
    WRITE,
    DONE,
  ]);

  await expect(screen.waitFor('1 decision without you')).resolves.toContain('a guess');
});

test('finds what the agent did not say, also a test that does not run any more', async () => {
  const desk = await createDesk();
  await Bun.write(desk.file('a.test.ts'), "test('adds', () => {});\n");
  const unsaid = {
    otherWays: ['ask for a limit'],
    proof: 'skip = true',
    reason: 'A large file is cut.',
    title: 'Only 100 lines are read',
    way: 'read 100 lines',
    weight: 'middle',
  };
  const small = { ...unsaid, title: 'It has a header', weight: 'low' };
  const invented = { ...unsaid, proof: 'this is nowhere', title: 'Invented' };
  await using screen = await work(desk, [
    { ...WRITE, args: { content: 'skip = true\n', path: 'import.toml' } },
    {
      args: { edits: [{ newText: 'test.skip(', oldText: 'test(' }], path: 'a.test.ts' },
      tool: 'edit',
    },
    DONE,
    { small: JSON.stringify([small, invented, unsaid]) },
  ]);

  const chat = await screen.waitFor('2 decisions without you');

  expect(chat).toMatch(/A test is skipped now +the agent did not say it/u);
  expect(chat).toMatch(/Only 100 lines are read +the agent did not say it/u);
  expect(chat).not.toMatch(/Invented|It has a header/u);
});

test('changes one decision in a copy, and tells the agent with the next message', async () => {
  const desk = await createDesk();
  await using screen = await work(desk, [
    decide(),
    WRITE,
    DONE,
    {
      second: { args: { command: 'printf "skip = false\\033[2J\\n" > import.toml' }, tool: 'bash' },
    },
    { second: { args: { command: 'cp import.toml seen.toml' }, tool: 'bash' } },
    { second: { text: 'Changed.' } },
    { repeat: 'messages' },
  ]);
  await screen.waitFor('1 decision without you');
  await openList(screen);

  await screen.press(RIGHT);
  await screen.press(ENTER);
  const changed = await screen.waitFor('your way: stop at the first error');
  const text = await desk.file('import.toml').text();
  await screen.press(ESCAPE);
  await screen.press(`go on${ENTER}`);
  // The message grows on the screen, and the names of the files end it.
  const heard = await screen.waitFor('seen.toml');

  expect(changed).toContain('+1 skip = false');
  expect(text).toBe('skip = false\u001B[2J\n');
  expect(heard).toContain('The developer took another way');
  expect(heard).toMatch(/Changed files: import.toml,\s+seen.toml/u);
});

test('leaves the files alone when the change fails or the developer stops it', async () => {
  const desk = await createDesk();
  await using screen = await work(desk, [
    decide(),
    WRITE,
    DONE,
    { second: { args: { command: 'echo no > import.toml; sleep 30' }, tool: 'bash' } },
  ]);
  await screen.waitFor('1 decision without you');
  await openList(screen);

  await screen.press('w');
  await screen.press(`ask me each time${ENTER}`);
  await screen.waitFor('bash echo no');
  await screen.press('s');
  await screen.waitFor('Stopped. Nothing changed.');

  await expect(desk.file('import.toml').text()).resolves.toBe('skip = true\n');
});

test('does not overwrite what the developer wrote in the meantime', async () => {
  const desk = await createDesk();
  await using screen = await work(desk, [
    decide(),
    WRITE,
    DONE,
    { second: { args: { command: 'echo no > import.toml; sleep 4' }, tool: 'bash' } },
    { second: { text: 'Changed.' } },
  ]);
  await screen.waitFor('1 decision without you');
  await openList(screen);

  await screen.press(RIGHT);
  await screen.press(ENTER);
  await screen.waitFor('bash echo no');
  await Bun.write(desk.file('import.toml'), 'mine\n');
  await screen.waitFor('The same lines changed in the meantime');

  await expect(desk.file('import.toml').text()).resolves.toBe('mine\n');
});

test('keeps the answers for the next time', async () => {
  const desk = await createDesk();
  {
    await using screen = await work(desk, [
      decide(),
      decide({ title: 'It has a result' }),
      { args: { command: 'true', tries: ['D2'] }, tool: 'bash' },
      DONE,
    ]);
    await screen.waitFor('2 decisions without you');
    await openList(screen);
    await screen.press('a');
    await screen.waitFor('1 of 2');
    await screen.press(ESCAPE);
    await screen.press(`/exit${ENTER}`);
    await screen.exited;
  }

  await using screen = await desk.open([], ['--continue']);
  await screen.waitFor('◆ 1 decision');
  const list = await openList(screen);
  await screen.press(ENTER);

  expect(list).toContain('1 of 2');
  await expect(screen.waitFor('2 of 2')).resolves.toContain('you keep it');
});

test('shows the text of a new file in the changes', async () => {
  const desk = await createDesk();
  await using screen = await work(desk, [WRITE, DONE]);

  await screen.press(`/changes${ENTER}`);

  await expect(screen.waitFor('+1 skip = true')).resolves.toContain('import.toml  +1 -0');
});

test('shows in the changes what a command wrote, and what the developer had before', async () => {
  const desk = await createDesk();
  await desk.file('old.txt').write('from before\n');
  await using screen = await desk.open(
    [
      { args: { command: 'echo made > new.txt; echo more >> README.md' }, tool: 'bash' },
      { text: 'All is written.' },
    ],
    ['--sandbox', 'local:folder'],
  );
  await screen.waitFor('What should we make?');
  await screen.press(`write it${ENTER}`);
  await screen.waitFor('All is written.');

  await screen.press(`/changes${ENTER}`);

  const shown = await screen.waitFor('new.txt  new  +1 -0');
  expect(shown).toContain('README.md  changed  +1 -0');
  expect(shown).toContain('+1 made');
  expect(shown).not.toContain('old.txt');
});

test('lets no changed file write codes to the terminal', async () => {
  const desk = await createDesk();
  const command = String.raw`printf 'safe \033]52;c;c3RvbGVu\007text\n' > new.txt`;
  await using screen = await desk.open(
    [{ args: { command }, tool: 'bash' }, DONE],
    ['--sandbox', 'local:folder'],
  );
  await screen.waitFor('What should we make?');
  await screen.press(`write it${ENTER}`);
  await screen.waitFor('The import is ready.');

  await screen.press(`/changes${ENTER}`);

  await expect(screen.waitFor('new.txt  new  +1 -0')).resolves.toContain('+1 safe text');
});
