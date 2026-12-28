import { describe, expect, it, setDefaultTimeout } from 'bun:test';
import path from 'node:path';

import type { FakeStep } from '@udon/model-fake';

import { createGuardedDesk, IN_PLACE, RESULTS, SEATBELT } from './in-place.fixture.ts';
import type { Guarded } from './in-place.fixture.ts';

// Each test runs the real command, also on a busy computer.
setDefaultTimeout(120_000);

const SEARCH: FakeStep = { args: { search: [{ query: 'udon' }] }, tool: 'web' };

function open(url: string): FakeStep {
  return { args: { steps: [{ do: 'open', url }] }, tool: 'browser' };
}

/** A desk whose developer chose a web search and a browser. */
async function choose(): Promise<Guarded> {
  const desk = await createGuardedDesk();
  await Bun.write(path.join(desk.home, 'config.yaml'), 'search: exa\nbrowser: agent-browser\n');
  return desk;
}

describe.skipIf(SEATBELT === null)('the web for a session in place', () => {
  it('is closed without the internet, also when the session goes on', async () => {
    const desk = await choose();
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

  it('never has a browser, because a page can lead it to each closed host', async () => {
    const desk = await choose();

    const { text } = await desk.run(
      ['run', ...IN_PLACE, '--allow-internet', 'work'],
      [open('https://nowhere.invalid'), RESULTS],
    );

    expect(text).toContain('Tool browser not found');
  });
});
