import { describe, expect, it, setDefaultTimeout } from 'bun:test';
import { chmod, exists, mkdir } from 'node:fs/promises';
import path from 'node:path';

import {
  bash,
  createGuardedDesk,
  IN_PLACE,
  REFUSED,
  RESULTS,
  SEATBELT,
} from './in-place.fixture.ts';
import type { Guarded } from './in-place.fixture.ts';
import { ask, git } from './shared-files.fixture.ts';

// Each test runs the real command, also on a busy computer.
setDefaultTimeout(120_000);

const NO_ACCESS = 0o000;
const OWNER = 0o700;
/** Git takes a submodule from a folder of this computer only when somebody allows it. */
const FROM_FOLDER = ['-c', 'protocol.file.allow=always'] as const;

/** Makes a repository with one commit. */
async function createRepository(folder: string, ...options: readonly string[]): Promise<void> {
  await mkdir(folder, { recursive: true });
  await git(folder, 'init', '--quiet', ...options);
  await git(folder, 'commit', '--quiet', '--allow-empty', '-m', 'first');
}

/** Adds a submodule to the project, and commits that. */
async function addSubmodule(desk: Guarded, place: string): Promise<void> {
  const source = path.join(desk.outside, 'library');
  await createRepository(source);
  await git(desk.repo, ...FROM_FOLDER, 'submodule', '--quiet', 'add', source, place);
  await git(desk.repo, 'commit', '--quiet', '-m', 'add the library');
}

async function listCommits(folder: string): Promise<string> {
  return ask(folder, 'log', '--all', '--format=%s');
}

const COMMIT = 'git -c user.name=A -c user.email=a@b.c commit --allow-empty -m second';

describe.skipIf(SEATBELT === null)('the repositories inside of a project, with a wall', () => {
  it('stay as they are, also when the agent moves them', async () => {
    const desk = await createGuardedDesk();
    const inner = path.join(desk.repo, 'vendor/inner');
    await createRepository(inner);

    const { text } = await desk.run(
      ['run', ...IN_PLACE, 'work'],
      [
        bash(`cd vendor/inner && ${COMMIT}`),
        bash(`mv vendor "$TMPDIR/v" && cd "$TMPDIR/v/inner" && ${COMMIT}; mv "$TMPDIR/v" vendor`),
        bash('echo x > vendor/inner/.git/config; echo ok > vendor/inner/new.txt'),
        RESULTS,
      ],
    );

    expect(text).toContain(REFUSED);
    await expect(listCommits(inner)).resolves.toBe('first');
    await expect(Bun.file(path.join(inner, 'new.txt')).text()).resolves.toBe('ok\n');
  });

  it('stay as they are when their Git folder has another place in the project', async () => {
    const desk = await createGuardedDesk();
    const inner = path.join(desk.repo, 'inner');
    await mkdir(path.join(desk.repo, 'meta'));
    await createRepository(inner, '--separate-git-dir', path.join(desk.repo, 'meta/inner'));

    await desk.run(
      ['run', ...IN_PLACE, 'work'],
      [
        bash(`cd inner && ${COMMIT}`),
        bash('echo x > meta/inner/config'),
        bash('rm inner/.git; echo "gitdir: ../other" > inner/.git'),
        RESULTS,
      ],
    );

    await expect(listCommits(inner)).resolves.toBe('first');
  });

  it('stay as they are when they are submodules, with files or empty', async () => {
    const desk = await createGuardedDesk();
    await addSubmodule(desk, 'library');
    const tree = path.join(desk.outside, 'tree');
    await git(desk.repo, 'worktree', 'add', '--quiet', '-b', 'side', tree);
    const work = [bash(`cd library && git init .; ${COMMIT}`), RESULTS];

    // A new work tree has only an empty folder for the submodule.
    await desk.run(['run', ...IN_PLACE, 'work'], work, tree);
    await desk.run(['run', ...IN_PLACE, 'work'], work);

    await expect(exists(path.join(tree, 'library/.git'))).resolves.toBeFalse();
    await expect(listCommits(path.join(desk.repo, 'library'))).resolves.toBe('first');
  });

  it.each([
    'rmdir vendor/library; mv "$TMPDIR/new/library" vendor/library',
    'mv vendor "$TMPDIR/old"; mv "$TMPDIR/new" vendor',
  ])('keep the place of an empty submodule with: %s', async (move) => {
    const desk = await createGuardedDesk();
    await addSubmodule(desk, 'vendor/library');
    const tree = path.join(desk.outside, 'tree');
    await git(desk.repo, 'worktree', 'add', '--quiet', '-b', 'side', tree);

    await desk.run(
      ['run', ...IN_PLACE, 'work'],
      [bash(`mkdir -p "$TMPDIR/new/library/own" && touch made; ${move}`), RESULTS],
      tree,
    );

    const found = await Promise.all(
      ['made', 'vendor/library/own'].map(async (name) => exists(path.join(tree, name))),
    );
    expect(found).toStrictEqual([true, false]);
  });

  // An editor looks into each repository of a project, and the settings of one can start a program.
  it.each([
    'git init src',
    'mkdir -p src/.GIT',
    'git init "$TMPDIR/new"; mv "$TMPDIR/new" src',
    'mkdir "$TMPDIR/new"; cd "$TMPDIR/new"; GIT_DIR=.gitx git init; mv .gitx .git; mv "$TMPDIR/new" "$OLDPWD/src"',
    'mkdir src; cd src; GIT_DIR=.gitx git init; mv .gitx .git',
  ])('get no new one with: %s', async (command) => {
    const desk = await createGuardedDesk();

    await desk.run(['run', ...IN_PLACE, 'work'], [bash('touch works'), bash(command), RESULTS]);

    const found = await Promise.all(
      ['works', 'src/.git'].map(async (name) => exists(path.join(desk.repo, name))),
    );
    expect(found).toStrictEqual([true, false]);
  });

  it('do not open another folder, whatever their settings say', async () => {
    const desk = await createGuardedDesk();
    const other = path.join(desk.outside, 'other');
    await createRepository(other);
    await git(desk.repo, 'config', 'core.worktree', desk.outside);
    await git(other, 'config', 'core.worktree', desk.repo);

    const work = [bash(`touch new.txt '${desk.outside}/a.txt' '${desk.repo}/b.txt'`), RESULTS];
    await desk.run(['run', ...IN_PLACE, 'work'], work);
    await desk.run(['run', ...IN_PLACE, 'work'], work, other);

    const names = [`${desk.repo}/new.txt`, `${other}/new.txt`, `${desk.outside}/a.txt`];
    const found = await Promise.all(names.map(async (name) => exists(name)));
    expect(found).toStrictEqual([true, true, false]);
  });

  it('start no agent when Udon cannot find all of them', async () => {
    const desk = await createGuardedDesk();
    const locked = path.join(desk.repo, 'locked');
    await mkdir(locked);
    await chmod(locked, NO_ACCESS);

    const { exitCode, shown } = await desk.tell(['run', ...IN_PLACE, 'work'], '', [
      bash('touch new.txt'),
    ]);
    await chmod(locked, OWNER);

    expect(exitCode).toBe(1);
    expect(shown).toContain('cannot look for all Git repositories');
    await expect(desk.file('new.txt').exists()).resolves.toBeFalse();
  });
});
