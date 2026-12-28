import { describe, expect, it, setDefaultTimeout, test } from 'bun:test';
import { exists } from 'node:fs/promises';
import path from 'node:path';

import type { FakeStep } from '@udon/model-fake';

import { createDesk, waitForFile } from './desk.fixture.ts';
import type { Desk } from './desk.fixture.ts';

setDefaultTimeout(60_000);

const ENTER = '\r';
const CONTROL_R = '\u0012';
const ESC = '\u001B';
const SHIFT_TAB = '\u001B[Z';
const PROGRAM = Bun.fileURLToPath(new URL('service.fixture.ts', import.meta.url));
const LIST = 'mcp__tasks__list_tasks';
const CREATE = 'mcp__tasks__create_task';
const RESULTS = { repeat: 'results' } as const;

function ask(args: object): FakeStep {
  return { args: { ...args }, tool: 'tool_search' };
}

const create = ask({ args: { title: 'buy noodles' }, call: CREATE });

function describeService(desk: Desk, list = path.join(desk.repo, 'tasks')): string {
  const place = { args: [PROGRAM, list], command: process.execPath };
  return `services:\n  tasks: ${JSON.stringify(place)}\n`;
}

/** A desk whose developer connected the service. */
async function connect(): Promise<Desk> {
  const desk = await createDesk();
  await Bun.write(path.join(desk.home, 'config.yaml'), describeService(desk));
  return desk;
}

async function openManual(desk: Desk, step: FakeStep): ReturnType<Desk['open']> {
  const screen = await desk.open([step, RESULTS]);
  await screen.waitFor('free mode');
  await screen.press(SHIFT_TAB);
  await screen.waitFor('auto mode');
  await screen.press(SHIFT_TAB);
  await screen.waitFor('manual mode');
  await screen.press(`go${ENTER}`);
  return screen;
}

async function share(): Promise<Desk> {
  const desk = await createDesk();
  await Bun.write(desk.file('.udon/config.yaml'), describeService(desk));
  return desk;
}

test('the agent finds a tool of a service, and uses it', async () => {
  const desk = await connect();

  const { text } = await desk.run(
    ['run', 'write a task'],
    [ask({ find: 'create a task' }), create, RESULTS],
  );

  expect(text).toContain(CREATE);
  expect(text).toContain('"title"');
  await expect(desk.file('tasks').text()).resolves.toBe('buy noodles\n');
});

test('--no-services starts no service, and the agent gets no tool for them', async () => {
  const desk = await createDesk();
  const mark = path.join(desk.repo, 'started');
  const place = { args: ['-c', `touch '${mark}'; cat`], command: '/bin/sh' };
  const services = `services:\n  own: ${JSON.stringify(place)}\n`;
  await Bun.write(path.join(desk.home, 'config.yaml'), services);

  const { text } = await desk.run(
    ['run', '--no-services', 'go'],
    [ask({ find: 'a task' }), RESULTS],
  );
  const withoutOption = await exists(mark);
  await desk.run(['run', 'go'], [{ text: 'Ready.' }]);

  expect(text).toContain('Tool tool_search not found');
  expect(withoutOption).toBeFalse();
  await expect(waitForFile(Bun.file(mark))).resolves.toBeUndefined();
});

test('a service of the developer starts outside of the project, where no agent can change files', async () => {
  const desk = await createDesk();
  await Bun.write(path.join(desk.home, 'config.yaml'), describeService(desk, 'tasks'));

  await desk.run(['run', 'write a task'], [create, RESULTS]);

  await expect(Bun.file(path.join(desk.home, 'tasks')).text()).resolves.toBe('buy noodles\n');
  await expect(desk.file('tasks').exists()).resolves.toBeFalse();
});

test('a service of the developer hears where the project is', async () => {
  const desk = await createDesk();
  // Pi fills in a variable that stands in a value.
  const project = path.join(path.dirname(desk.repo), 'it costs $HOME');
  const script = `exec "${process.execPath}" "${PROGRAM}" "$UDON_PROJECT_DIR/tasks"`;
  const place = { args: ['-c', script], command: '/bin/sh' };
  await Bun.write(path.join(project, 'README.md'), '# Another project\n');
  await Bun.write(
    path.join(desk.home, 'config.yaml'),
    `services:\n  tasks: ${JSON.stringify(place)}\n`,
  );

  await desk.run(['run', 'write a task'], [create, RESULTS], project);

  await expect(Bun.file(path.join(project, 'tasks')).text()).resolves.toBe('buy noodles\n');
});

test('without a service, the agent has no tool for them', async () => {
  const desk = await createDesk();

  const { text } = await desk.run(['run', 'look'], [ask({ find: 'tasks' }), RESULTS]);

  expect(text).toContain('tool_search not found');
});

describe('in manual mode', () => {
  it('a change in a service waits for a yes', async () => {
    const desk = await connect();
    await using screen = await openManual(desk, create);

    const question = await screen.waitFor('Do this in a service?');
    await screen.press(ESC);
    await screen.waitFor('said no to this step');

    expect(question).toContain('buy noodles');
    await expect(desk.file('tasks').exists()).resolves.toBeFalse();
  });

  it('a tool that only reads runs at once', async () => {
    const desk = await connect();
    await using screen = await openManual(desk, ask({ call: LIST }));

    await expect(screen.waitFor('no tasks')).resolves.not.toContain('Do this in a service?');
  });
});

describe('a service in the file of the project', () => {
  it('does not start when nobody can say yes', async () => {
    const desk = await share();

    await desk.run(['run', 'write a task'], [create, RESULTS]);

    await expect(desk.file('tasks').exists()).resolves.toBeFalse();
  });

  it('works after a yes', async () => {
    const desk = await share();
    await using screen = await desk.open([create, RESULTS]);

    await screen.waitFor('What should we make?');
    await screen.press(`go${ENTER}`);
    await screen.waitFor('Connect the services of this project?');
    await screen.press(CONTROL_R);

    await expect(screen.waitFor('created buy noodles')).resolves.toContain('used your services');
  });
});
