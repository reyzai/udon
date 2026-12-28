import { describe, expect, it, setDefaultTimeout } from 'bun:test';
import { chmod, exists } from 'node:fs/promises';
import path from 'node:path';

import type { FakeStep } from '@udon/model-fake';

import { createGuardedDesk, IN_PLACE, RESULTS, SEATBELT } from './in-place.fixture.ts';
import type { Guarded } from './in-place.fixture.ts';
import { git } from './shared-files.fixture.ts';

// Each test runs the real command, also on a busy computer.
setDefaultTimeout(120_000);

const OWNER = 0o700;
const INTERNET = ['run', ...IN_PLACE, '--allow-internet'] as const;
const SEARCH: FakeStep = { args: { search: [{ query: 'udon' }] }, tool: 'web' };

function open(url: string): FakeStep {
  return { args: { steps: [{ do: 'open', url }] }, tool: 'browser' };
}

/** A desk whose developer chose a web search and this browser. */
async function choose(browser: string): Promise<Guarded> {
  const desk = await createGuardedDesk();
  const config = `search: exa\nbrowser: ${browser}\n`;
  await Bun.write(path.join(desk.home, 'config.yaml'), config);
  return desk;
}

describe.skipIf(SEATBELT === null)('the web for a session in place', () => {
  it('is closed without the internet, also when the session goes on', async () => {
    const desk = await choose('agent-browser');
    const work = [SEARCH, open('https://nowhere.invalid'), { text: 'Done.' }];

    const first = await desk.run(['run', ...IN_PLACE, 'work'], work);
    const withInternet = await desk.run(['resume', '--allow-internet', 'work'], [SEARCH, RESULTS]);
    const last = await desk.run(['resume', 'work'], work);

    for (const { events } of [first, last]) {
      const shown = JSON.stringify(events);
      expect(shown).toContain('Tool web not found');
      expect(shown).toContain('Tool browser not found');
    }
    expect(withInternet.text).toContain('Udon has no key for Exa');
  });

  it.each([
    ['http://localhost:3000', 'is on this computer or in its network'],
    ['http://192.168.1.1', 'is on this computer or in its network'],
    ['https://API.remote.invalid./pulls', 'is closed for this session'],
    ['https://denied.invalid:8443', 'is closed for this session'],
  ])('does not open %s in the browser', async (url, reason) => {
    const desk = await choose('agent-browser');
    await git(desk.repo, 'remote', 'add', 'web', 'https://remote.invalid/a/b.git');

    const { events } = await desk.run(
      [...INTERNET, '--deny-host', 'denied.invalid', 'work'],
      [open(url), RESULTS],
    );

    expect(JSON.stringify(events)).toContain(reason);
  });

  it('never has the browser of the developer, because it has their logins', async () => {
    const desk = await choose('ardia');
    // The desk looks in this folder first, so no test reaches the browser of who runs it.
    const ardia = path.join(desk.repo, '../quiet/ardia');
    await Bun.write(ardia, `#!/bin/sh\ntouch '${desk.outside}/opened'\n`);
    await chmod(ardia, OWNER);

    const { text } = await desk.run(
      [...INTERNET, 'work'],
      [open('https://nowhere.invalid'), RESULTS],
    );

    expect(text).toContain('Tool browser not found');
    await expect(exists(path.join(desk.outside, 'opened'))).resolves.toBeFalse();
  });
});
