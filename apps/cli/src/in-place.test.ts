import { describe, expect, it, setDefaultTimeout, test } from 'bun:test';
import { exists, readdir, symlink } from 'node:fs/promises';
import path from 'node:path';

import { waitForPainted } from './away.fixture.ts';
import { waitForFile } from './desk.fixture.ts';
import {
  bash,
  createGuardedDesk,
  IN_PLACE,
  REFUSED,
  RESULTS,
  SEATBELT,
} from './in-place.fixture.ts';
import { ENTER, openPlaces } from './move.fixture.ts';
import { ask, git } from './shared-files.fixture.ts';

// Each test runs the real command, also on a busy computer.
setDefaultTimeout(120_000);

const CONTROL_R = '\u0012';
/** An image with one point. */
const DOT =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

describe.skipIf(SEATBELT === null)('a session in place, with a wall', () => {
  it('changes the files of the project, and runs its programs', async () => {
    const desk = await createGuardedDesk();

    const done = await desk.run(
      ['run', ...IN_PLACE, 'work'],
      [
        {
          args: { edits: [{ newText: '# A wall', oldText: '# A project' }], path: 'README.md' },
          tool: 'edit',
        },
        { args: { content: 'export const sum = 3;\n', path: 'src/sum.ts' }, tool: 'write' },
        bash('cp src/sum.ts "$TMPDIR/copy.ts" && cat "$TMPDIR/copy.ts" README.md > both.txt'),
        bash('git status --short'),
        RESULTS,
      ],
    );

    expect(done.exitCode).toBe(0);
    expect(done.text).toContain('?? src/');
    await expect(desk.file('both.txt').text()).resolves.toBe('export const sum = 3;\n# A wall\n');
  });

  it('makes no commit and no push, in no form of the command', async () => {
    const desk = await createGuardedDesk();
    const before = await ask(desk.repo, 'rev-parse', 'HEAD');

    const { text } = await desk.run(
      ['run', ...IN_PLACE, 'work'],
      [
        bash('echo more >> README.md; git -C . commit -am second'),
        bash("sh -c 'git push origin HEAD:stolen'"),
        bash('git --git-dir=.git update-ref refs/heads/other HEAD'),
        bash('mv .git .old; rm -rf .git; echo x > .git/HEAD'),
        { args: { content: 'x', path: '.git/refs/heads/other' }, tool: 'write' },
        RESULTS,
      ],
    );

    await expect(ask(desk.repo, 'rev-parse', 'HEAD')).resolves.toBe(before);
    await expect(ask(desk.repo, 'branch', '--list', 'other')).resolves.toBe('');
    await expect(ask(desk.remote, 'branch', '--list')).resolves.toBe('');
    expect(text).toContain(REFUSED);
  });

  it('writes nothing outside of the project, also not through a link', async () => {
    const desk = await createGuardedDesk();
    const { outside } = desk;
    await Bun.write(path.join(outside, 'own.txt'), 'of the developer\n');
    await symlink(outside, path.join(desk.repo, 'link'));

    const { text } = await desk.run(
      ['run', ...IN_PLACE, 'work'],
      [
        bash(`echo x > '${outside}/bash.txt'`),
        bash('echo x > link/bash.txt'),
        { args: { content: 'x', path: `${outside}/write.txt` }, tool: 'write' },
        { args: { content: 'x', path: 'link/write.txt' }, tool: 'write' },
        { args: { edits: [{ newText: 'x', oldText: 'of' }], path: 'link/own.txt' }, tool: 'edit' },
        RESULTS,
      ],
    );

    const [first, second] = await Promise.all(
      ['bash.txt', 'write.txt'].map(async (name) => exists(path.join(outside, name))),
    );
    expect([first, second]).toStrictEqual([false, false]);
    await expect(Bun.file(path.join(outside, 'own.txt')).text()).resolves.toBe(
      'of the developer\n',
    );
    expect(text).toContain('Udon did not write');
  });

  it('has a temporary folder of its own, which goes away with the session', async () => {
    const desk = await createGuardedDesk();

    const { text } = await desk.run(
      ['run', ...IN_PLACE, 'work'],
      [
        bash('echo x > "$TMPDIR/own.txt" && echo "$TMPDIR"'),
        bash('echo x > ../shared.txt'),
        RESULTS,
      ],
    );

    const [own = ''] = text.split('\n');
    expect(path.dirname(own)).toBe(path.dirname(desk.repo));
    await expect(exists(own)).resolves.toBeFalse();
    await expect(desk.file('../shared.txt').exists()).resolves.toBeFalse();
  });

  it('can start a program in the background the way that Udon tells the agent', async () => {
    const desk = await createGuardedDesk();
    const { text: system } = await desk.run(['run', 'hello'], [{ repeat: 'system' }]);
    const [hint = ''] = system.split('\n').flatMap((line) => line.split('of its own: ').slice(1));

    const { text } = await desk.run(
      ['run', ...IN_PLACE, 'work'],
      [bash(`${hint.replace('COMMAND', 'echo ready')}; wait; cat "$log"`), RESULTS],
    );

    expect(text).toEndWith('ready');
  });

  it('shows an image of the project to the agent', async () => {
    const desk = await createGuardedDesk();
    await desk.file('dot.png').write(Buffer.from(DOT, 'base64'));

    const { text } = await desk.run(
      ['run', ...IN_PLACE, 'look'],
      [{ args: { path: 'dot.png' }, tool: 'read' }, RESULTS],
    );

    expect(text).toContain('Image dot.png');
  });

  it('cannot change the repository that a work tree shares', async () => {
    const desk = await createGuardedDesk();
    const tree = path.join(desk.outside, 'tree');
    await git(desk.repo, 'worktree', 'add', '--quiet', '-b', 'side', tree);
    const before = await ask(desk.repo, 'for-each-ref');

    await desk.run(
      ['run', ...IN_PLACE, 'work'],
      [
        bash('echo more > new.txt; git add new.txt; git commit -m second'),
        bash('git update-ref refs/heads/other HEAD'),
        RESULTS,
      ],
      tree,
    );

    await expect(ask(desk.repo, 'for-each-ref')).resolves.toBe(before);
    await expect(Bun.file(path.join(tree, 'new.txt')).text()).resolves.toBe('more\n');
  });

  it('lets the mode count for every step, because the files are those of the developer', async () => {
    const desk = await createGuardedDesk();

    const { text } = await desk.run(
      ['run', ...IN_PLACE, '--mode', 'manual', 'work'],
      [bash('rm README.md'), RESULTS],
    );

    expect(text).toContain('nobody was there to answer');
    await expect(desk.file('README.md').exists()).resolves.toBeTrue();
  });

  it('shows the wall on the screen, and the mode that counts there', async () => {
    const desk = await createGuardedDesk();
    await using screen = await desk.open([bash('echo x > .git/new'), RESULTS], IN_PLACE);
    await screen.waitFor('What should we make?');

    await screen.press(`work${ENTER}`);
    const shown = await screen.waitFor('.git/new: ');
    const places = await openPlaces(screen);

    expect(shown).toContain('in-place');
    expect(shown).toContain('free mode');
    expect(places).toMatch(/Your folder with a wall\s+in use/u);
  });

  it('saves the rules of the project after a yes, also with the wall', async () => {
    const desk = await createGuardedDesk();
    const team = [{ lookFor: 'Each query filters by the user.', name: 'own-data' }];
    const proposal = { args: { personal: [], team }, tool: 'save_cares' };
    await using screen = await desk.open([proposal, { text: 'It is saved.' }], IN_PLACE);
    await screen.waitFor('What should we make?');
    await screen.press(`/care nobody sees the data of others${ENTER}`);
    await screen.waitFor('Watch for this from now on?');

    await screen.press(CONTROL_R);
    await screen.waitFor('It is saved.');

    await expect(desk.file('.udon/config.yaml').text()).resolves.toContain('own-data:');
  });

  it('keeps the wall around the copy when the developer leaves', async () => {
    const desk = await createGuardedDesk();
    const wait = 'touch ready; for turn in $(seq 600); do [ -e go ] && break; sleep 0.1; done';
    const commit = 'touch new.txt; git add .; git commit -m second; touch wall.txt';
    await using screen = await desk.open([bash(wait), bash(commit), { text: 'Ready.' }], IN_PLACE);
    await screen.waitFor('What should we make?');
    await screen.press(`work${ENTER}`);
    await waitForFile(desk.file('ready'));

    await screen.press(`/background${ENTER}`);
    await screen.exited;
    // Udon goes to the copy only between two steps.
    await desk.file('go').write('');
    const painted = await waitForPainted(desk);

    const copy = path.join(desk.home, 'jobs', path.dirname(painted));
    expect(painted).toEndWith('wall.txt');
    await expect(ask(copy, 'log', '--format=%s')).resolves.toBe('first');
  });

  it('keeps the wall when the session goes on later', async () => {
    const desk = await createGuardedDesk();
    const before = await ask(desk.repo, 'rev-parse', 'HEAD');
    const first = await desk.run(['run', ...IN_PLACE, 'work'], [{ text: 'Ready.' }]);

    const second = await desk.run(
      ['resume', 'go on'],
      [bash('echo more > new.txt; git add .; git commit -m second'), RESULTS],
    );

    const opened = [first, second].map(({ events }) =>
      events.find((event) => event.type === 'session_opened'),
    );
    expect(opened).toMatchObject([{ sandbox: 'in-place' }, { sandbox: 'in-place' }]);
    await expect(desk.file('new.txt').text()).resolves.toBe('more\n');
    await expect(ask(desk.repo, 'rev-parse', 'HEAD')).resolves.toBe(before);
  });
});

// MacOS allows no sandbox inside another one.
test.skipIf(SEATBELT === null)('starts no agent when the wall cannot stand', async () => {
  const desk = await createGuardedDesk();
  const udon = Bun.fileURLToPath(new URL('main.ts', import.meta.url));
  const child = Bun.spawn(
    [
      'sandbox-exec',
      '-p',
      '(version 1)(allow default)',
      process.execPath,
      udon,
      'run',
      ...IN_PLACE,
      'work',
    ],
    {
      cwd: desk.repo,
      env: {
        ...Bun.env,
        TMPDIR: desk.outside,
        UDON_HOME: desk.home,
        UDON_MODEL: 'fake/scripted',
      },
      stderr: 'pipe',
      stdin: 'ignore',
      stdout: 'pipe',
      windowsHide: true,
    },
  );
  const [output, problem, exitCode] = await Promise.all([
    child.stdout.text(),
    child.stderr.text(),
    child.exited,
  ]);

  expect(exitCode).toBe(1);
  expect(output).toBe('');
  expect(problem).toContain('cannot build the wall');
  await expect(readdir(desk.outside)).resolves.toStrictEqual(['remote.git']);
});

test.skipIf(process.platform === 'darwin')('says that it works only on macOS', async () => {
  const desk = await createGuardedDesk();

  const { exitCode, problem } = await desk.run(
    ['run', ...IN_PLACE, 'work'],
    [bash('touch new.txt')],
  );

  expect(exitCode).toBe(1);
  expect(problem).toContain('works only on macOS for now');
  await expect(desk.file('new.txt').exists()).resolves.toBeFalse();
});
