import { expect, setDefaultTimeout, test } from 'bun:test';
import path from 'node:path';

import { createDesk } from './desk.fixture.ts';

// Each test starts the real command several times, also on a busy computer.
setDefaultTimeout(60_000);

const PROGRAM = Bun.fileURLToPath(new URL('service.fixture.ts', import.meta.url));
const create = {
  args: { args: { title: 'buy noodles' }, call: 'mcp__tasks__create_task' },
  tool: 'tool_search',
} as const;
const RESULTS = { repeat: 'results' } as const;

test('a program adds a service, and the agent uses it', async () => {
  const desk = await createDesk();
  const command = [process.execPath, PROGRAM, path.join(desk.repo, 'tasks')];

  const added = await desk.tell(['mcp', 'add', 'tasks', '--', ...command], '');
  const listed = await desk.tell(['mcp', 'list', '--json'], '');
  await desk.run(['run', 'write a task'], [create, RESULTS]);

  expect(added).toMatchObject({ exitCode: 0 });
  expect(JSON.parse(listed.shown)).toStrictEqual([
    { args: command.slice(1), command: process.execPath, name: 'tasks' },
  ]);
  await expect(desk.file('tasks').text()).resolves.toBe('buy noodles\n');
});

test('a new command takes the place of the old one, and the rest of the file stays', async () => {
  const desk = await createDesk();
  const file = Bun.file(path.join(desk.home, 'config.yaml'));
  const before = '# mine\nmemory: ask\nservices:\n  linear: https://mcp.linear.app/mcp\n';
  await file.write(before);

  await desk.tell(['mcp', 'add', 'tasks', '--', 'old', '-y'], '');
  await desk.tell(['mcp', 'add', 'tasks', '--', 'new'], '');
  const listed = await desk.tell(['mcp', 'list'], '');
  const removed = await desk.tell(['mcp', 'remove', 'tasks'], '');

  expect(listed.shown).toBe('linear  https://mcp.linear.app/mcp\ntasks  new\n');
  expect(removed).toMatchObject({ exitCode: 0 });
  await expect(file.text()).resolves.toBe(before);
});

test('the list keeps the values of headers and variables to itself', async () => {
  const desk = await createDesk();
  await Bun.write(
    path.join(desk.home, 'config.yaml'),
    'services:\n  one:\n    url: https://one.example/mcp\n    headers: { Authorization: a-secret }\n  two:\n    command: two\n    env: { KEY: a-secret }\n',
  );

  const { shown } = await desk.tell(['mcp', 'list', '--json'], '');

  expect(JSON.parse(shown)).toStrictEqual([
    { name: 'one', url: 'https://one.example/mcp' },
    { args: [], command: 'two', name: 'two' },
  ]);
});

test.each([
  ['a name that does not fit', ['add', 'my tasks', '--', 'server']],
  ['an address, which can need a sign-in', ['add', 'tasks', '--', 'https://tasks.example/mcp']],
  ['to remove a service that is not there', ['remove', 'tasks']],
])('refuses %s, and changes nothing', async (...[, args]) => {
  const desk = await createDesk();

  const { exitCode } = await desk.tell(['mcp', ...args], '');

  expect(exitCode).toBe(1);
  await expect(Bun.file(path.join(desk.home, 'config.yaml')).exists()).resolves.toBeFalse();
});
