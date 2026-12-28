import { describe, expect, it, setDefaultTimeout, test } from 'bun:test';
import { mkdir, symlink } from 'node:fs/promises';
import path from 'node:path';

import { removeSandboxes } from './containers.fixture.ts';
import { createDesk } from './desk.fixture.ts';

// Each proof has a container of its own, and the engine can be busy.
setDefaultTimeout(240_000);

const DOCKER = ['--sandbox', 'local:docker'] as const;
const RECIPE = '.udon/environment.yaml';
const GOOD = `# Made by the agent
prepare: { run: test -e /opt/rows || echo row > /opt/rows }
check: test "$(cat /opt/rows)" = row && test -e README.md
`;

function prove(recipe: string): { args: { recipe: string }; tool: string } {
  return { args: { recipe }, tool: 'prove_recipe' };
}

describe.skipIf(Bun.which('docker') === null)('a recipe that the agent writes', () => {
  it('gets into the project after it worked, and does not run without a yes', async () => {
    const desk = await createDesk();

    const { exitCode, shown } = await desk.tell(['setup', ...DOCKER], '', [
      prove(GOOD),
      { args: { command: 'test -e /opt/rows && echo it ran || echo it waits' }, tool: 'bash' },
      { repeat: 'results' },
    ]);
    await removeSandboxes(desk);

    expect(exitCode).toBe(0);
    await expect(desk.file(RECIPE).text()).resolves.toBe(GOOD);
    expect(shown).toContain('it waits');
    expect(shown).toContain('To allow it now: udon environment');
  });

  it('comes from the screen too, in a container of its own', async () => {
    const desk = await createDesk();
    await using screen = await desk.open([prove(GOOD), { text: 'It works.' }]);
    await screen.waitFor('What should we make?');
    await screen.press('/setup\r');
    await screen.waitFor('for new sessions of this project');
    // Before the end of the turn, the key only stops the work.
    const shown = await screen.waitFor('What is next?');
    await screen.press('\u0003');
    await screen.exited;
    await removeSandboxes(desk);

    // The chat shows the word of the developer, and not the long order.
    expect(shown).toContain('/setup');
    expect(shown).not.toContain('Write the recipe of this project');
    expect(shown).toMatch(/local · (?:docker|podman)/u);
    await expect(desk.file(RECIPE).text()).resolves.toBe(GOOD);
  });

  it.each([
    ['folder', '.udon', '../shared'],
    ['file', RECIPE, '../../shared/environment.yaml'],
  ])('does not change what a link leads to while it is tried: %s', async (...[, link, target]) => {
    const desk = await createDesk();
    const shared = path.join(desk.repo, '../shared');
    const real = Bun.file(path.join(shared, 'environment.yaml'));
    await real.write('check: exit 0');
    await mkdir(path.dirname(path.join(desk.repo, link)), { recursive: true });
    // An absolute link leads to the same place from the copy too.
    await symlink(
      path.resolve(path.dirname(path.join(desk.repo, link)), target),
      path.join(desk.repo, link),
    );

    const { text } = await desk.run(
      ['run', ...DOCKER, 'work'],
      [prove('check: exit 1'), { repeat: 'results' }],
    );
    await removeSandboxes(desk);

    expect(text).toContain('The recipe does not work');
    await expect(real.text()).resolves.toBe('check: exit 0');
  });

  it.each([
    ['its check fails', 'check: echo no such table; exit 1', 'no such table'],
    [
      'prepare works only once',
      'prepare: { run: mkdir /opt/rows }\ncheck: exit 0',
      'Runs prepare a second time',
    ],
    ['it has no check', 'install: { run: exit 0 }', 'needs a "check"'],
  ])('stays out of the project when %s', async (...[, recipe, told]) => {
    const desk = await createDesk();

    const { text } = await desk.run(
      ['run', ...DOCKER, 'work'],
      [prove(recipe), { repeat: 'results' }],
    );
    await removeSandboxes(desk);

    expect(text).toContain(told);
    expect(text).toContain('The recipe does not work');
    await expect(desk.file(RECIPE).exists()).resolves.toBe(false);
  });
});

test('refuses to set up a project where a recipe cannot run', async () => {
  const desk = await createDesk();

  const { exitCode, shown } = await desk.tell(['setup', '--sandbox', 'local:folder'], '');

  expect(exitCode).toBe(1);
  expect(shown).toContain('it cannot run there');
});
