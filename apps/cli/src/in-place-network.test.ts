import { describe, expect, it, setDefaultTimeout, test } from 'bun:test';
import { chmod } from 'node:fs/promises';
import path from 'node:path';

import type { FakeStep } from '@udon/model-fake';

import { createDesk } from './desk.fixture.ts';
import type { Desk } from './desk.fixture.ts';
import { bash, createGuardedDesk, IN_PLACE, RESULTS, SEATBELT } from './in-place.fixture.ts';
import { git } from './shared-files.fixture.ts';

// Each test runs the real command, also on a busy computer.
setDefaultTimeout(120_000);

const OWNER = 0o700;

/**
 * With `--noproxy ''`, curl asks the way out of the sandbox also for this computer. A host that is
 * closed answers with 403, and one that is only not there with another number.
 */
function visit(...places: readonly (number | string | undefined)[]): FakeStep {
  const visits = places.map((place) => {
    const host = typeof place === 'string' ? place : `127.0.0.1:${place}`;
    return `echo "${host} $(curl --silent --max-time 10 --noproxy '' --write-out ' %{http_code}' 'http://${host}/' | tr '\\n' ' ')"`;
  });
  return bash(visits.join('; '));
}

function serve(): Bun.Server<undefined> {
  return Bun.serve({ fetch: () => new Response('open door'), port: 0 });
}

async function allow(desk: Desk, ...hosts: readonly string[]): Promise<void> {
  await Bun.write(path.join(desk.home, 'config.yaml'), `allowed-hosts: ${JSON.stringify(hosts)}\n`);
}

describe.skipIf(SEATBELT === null)('the network of a session in place', () => {
  it('reaches only the hosts that the personal file allows', async () => {
    const desk = await createGuardedDesk();
    using open = serve();
    using shut = serve();
    await allow(desk, `127.0.0.1:${open.port}`);

    const { text } = await desk.run(
      ['run', ...IN_PLACE, 'work'],
      [visit(open.port, shut.port, 'nowhere.invalid'), RESULTS],
    );

    expect(text).toContain(`${open.port} open door 200`);
    expect(text).toMatch(new RegExp(`${shut.port}.* 403`, 'u'));
    expect(text).toMatch(/nowhere\.invalid.* 403/u);
  });

  it('opens the internet for one run, but not this computer or a bare address', async () => {
    const desk = await createGuardedDesk();
    using own = serve();
    const { port } = own;
    const closed = [`127.0.0.1:${port}`, `localhost:${port}`, `127.1:${port}`, '192.0.2.1'];

    const { text } = await desk.run(
      ['run', ...IN_PLACE, '--allow-internet', 'work'],
      [visit('nowhere.invalid', ...closed), RESULTS],
    );

    const [internet, ...others] = text.split('\n');
    expect(internet).toStartWith('nowhere.invalid');
    expect(internet).not.toEndWith('403');
    expect(others.filter((line) => !line.endsWith('403'))).toStrictEqual([]);
    expect(others).toHaveLength(closed.length);
  });

  it('keeps a denied host closed, also when the personal file allows it', async () => {
    const desk = await createGuardedDesk();
    using own = serve();
    const { port } = own;
    await allow(desk, `127.0.0.1:${port}`, '*.git.invalid');
    const closed = [`127.0.0.1:${port}`, `127.1:${port}`, `2130706433:${port}`];
    const names = ['git.invalid', 'GIT.invalid.', 'api.git.invalid', 'code.invalid:8080'];
    const deny = ['127.0.0.1', 'git.invalid', 'code.invalid'].flatMap((host) => [
      '--deny-host',
      host,
    ]);

    const { text } = await desk.run(
      ['run', ...IN_PLACE, '--allow-internet', ...deny, 'work'],
      [visit(...closed, ...names), RESULTS],
    );

    const lines = text.split('\n');
    expect(lines).toHaveLength(closed.length + names.length);
    expect(lines.filter((line) => !line.endsWith('403'))).toStrictEqual([]);
  });

  it('keeps the hosts of all Git remotes closed, whatever is allowed', async () => {
    const desk = await createGuardedDesk();
    const inner = path.join(desk.repo, 'inner');
    await git(desk.repo, 'init', '--quiet', inner);
    await git(desk.repo, 'remote', 'add', 'web', 'https://user@web.invalid:8443/a/b.git');
    await git(desk.repo, 'remote', 'add', 'short', 'git@short.invalid:a/b.git');
    await git(inner, 'remote', 'add', 'inner', 'ssh://git@inner.invalid:22/a/b.git');
    await git(inner, 'config', 'url.https://push.invalid/.pushInsteadOf', 'https://read.invalid/');
    await git(inner, 'remote', 'add', 'other', 'https://read.invalid/a.git');
    await allow(desk, 'web.invalid');
    const hosts = ['web', 'short', 'inner', 'push', 'read'].map((name) => `${name}.invalid`);

    const { text } = await desk.run(
      ['run', ...IN_PLACE, '--allow-internet', 'work'],
      [visit(...hosts, 'free.invalid'), RESULTS],
    );

    const closed = text.split('\n').filter((line) => line.endsWith('403'));
    expect(closed.map((line) => line.split(' ')[0])).toStrictEqual(hosts);
  });

  it('knows the real host behind a short name of ssh', async () => {
    const desk = await createGuardedDesk();
    const config = path.join(desk.outside, 'ssh-config');
    await Bun.write(config, 'Host work\n  HostName real.invalid\n');
    // The desk looks in this folder first.
    const ssh = path.join(desk.repo, '../quiet/ssh');
    await Bun.write(ssh, `#!/bin/sh\nexec '${Bun.which('ssh')}' -F '${config}' "$@"\n`);
    await chmod(ssh, OWNER);
    await git(desk.repo, 'remote', 'add', 'work', 'git@work:a/b.git');

    const { text } = await desk.run(
      ['run', ...IN_PLACE, '--allow-internet', 'work'],
      [visit('real.invalid'), RESULTS],
    );

    expect(text).toEndWith('403');
  });
});

test.each([[['--allow-internet']], [['--deny-host', 'git.invalid']]])(
  '%p starts no agent in a session without a wall',
  async (option) => {
    const desk = await createDesk();

    const { exitCode, shown } = await desk.tell(['run', ...option, 'paint'], '', [
      bash('touch wall.txt'),
    ]);

    expect(exitCode).toBe(1);
    expect(shown).toContain('in-place');
    await expect(desk.file('wall.txt').exists()).resolves.toBeFalse();
  },
);

test('a host to deny has the form of an allowed one', async () => {
  const desk = await createDesk();

  const { exitCode, shown } = await desk.tell(
    ['run', ...IN_PLACE, '--deny-host', 'https://git.invalid', 'paint'],
    '',
    [],
  );

  expect(exitCode).toBe(1);
  expect(shown).toContain('Name a host, for example');
});
