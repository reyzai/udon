import { describe, expect, it, setDefaultTimeout } from 'bun:test';
import path from 'node:path';

import type { FakeStep } from '@udon/model-fake';

import { bash, createGuardedDesk, hasPrograms, IN_PLACE, RESULTS } from './in-place.fixture.ts';

// Each test runs the real command, also on a busy computer.
setDefaultTimeout(120_000);

/** With `--noproxy ''`, curl asks the way out of the sandbox also for this computer. */
function visit(port: number | undefined): FakeStep {
  return bash(`curl --silent --max-time 10 --noproxy '' http://127.0.0.1:${port}; true`);
}

describe.skipIf(!hasPrograms)('the network of a session in place', () => {
  it('reaches only the hosts that the personal file allows', async () => {
    const desk = await createGuardedDesk();
    using open = Bun.serve({ fetch: () => new Response('open door'), port: 0 });
    using shut = Bun.serve({ fetch: () => new Response('shut door'), port: 0 });
    await Bun.write(
      path.join(desk.home, 'config.yaml'),
      `allowed-hosts: ['127.0.0.1:${open.port}']\n`,
    );

    const { text } = await desk.run(
      ['run', ...IN_PLACE, 'work'],
      [visit(open.port), visit(shut.port), RESULTS],
    );

    expect(text).toContain('open door');
    expect(text).not.toContain('shut door');
  });
});
