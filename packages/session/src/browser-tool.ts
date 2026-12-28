import { defineTool } from '@earendil-works/pi-coding-agent';
import type { AbilityAnswer, BrowserStep } from '@udon/provider-api';
import { Type } from 'typebox';

import { answerFromOutside } from './ability-answer.ts';
import { browserCall } from './browser-steps.ts';
import { isInOwnNetwork, normalizeHost } from './own-network.ts';
import type { Workplace } from './workplace.ts';

const {
  Array: array,
  Literal: literal,
  Object: object,
  Optional: optional,
  String: string,
  Union: union,
} = Type;

const MAX_STEPS = 20;
const HOSTED =
  '\nThis browser runs at a service on the internet. It cannot open localhost or an address of the network of the developer.';
const LOCAL = /^(?:localhost|127\.0\.0\.1|::1)$/u;

const NAMES = [
  'open',
  'look',
  'read',
  'click',
  'fill',
  'select',
  'press',
  'scroll',
  'wait',
  'back',
  'screenshot',
] as const;
const STEP = object({
  do: union(NAMES.map((name) => literal(name))),
  key: optional(string()),
  on: optional(string({ description: 'An element of the last look, for example e5' })),
  text: optional(string()),
  to: optional(union([literal('down'), literal('up')])),
  url: optional(string()),
});

type Run = (steps: readonly BrowserStep[], signal?: AbortSignal) => Promise<AbilityAnswer>;

interface Browser {
  readonly isHosted: boolean;
  readonly run: Run;
}

/** Lets the agent use pages in a browser that the developer chose. */
export function createBrowserTool(
  place: Pick<Workplace, 'describe' | 'sandbox' | 'wall'>,
  { isHosted, run }: Browser,
): ReturnType<typeof defineTool> {
  const find = async (url: string): Promise<string> => {
    const address = await (isHosted ? checkPublic(url) : findAddress(url, place));
    if (place.wall?.isDenied(new URL(address)) === true) {
      throw new Error(`${address} is closed for this session. Look for no way around it.`);
    }
    return address;
  };
  return defineTool({
    description: `Uses a web page in a real browser, for example to try what you built. One call does several steps and stops at the first that fails. The page stays open between calls.
The steps: {"do":"open","url"}, {"do":"look"} lists the elements with names such as e5, {"do":"read"} gives the text, {"do":"click","on":"e5"}, {"do":"fill","on":"e5","text"}, {"do":"select","on":"e5","text"}, {"do":"press","key":"Enter"}, {"do":"scroll","to":"down"}, {"do":"wait","text"} waits until the page shows this text, {"do":"back"}, {"do":"screenshot"}.
Look before you use an element, and again after the page changed. A look costs much less than a screenshot, so take a screenshot only to judge how it looks. The browser can have the logins of the developer: send, buy, delete or publish nothing there that they did not ask for.${isHosted ? HOSTED : ''}`,
    execute: async (...call) => {
      const [, input, signal] = call;
      const { steps } = browserCall.parse(input);
      const allowed: BrowserStep[] = [];
      for (const step of steps) {
        allowed.push(step.do === 'open' ? { ...step, url: await find(step.url) } : step);
      }
      return answerFromOutside(await run(allowed, signal));
    },
    // The steps of two calls must not mix in one page.
    executionMode: 'sequential',
    label: 'Browser',
    name: 'browser',
    parameters: object({ steps: array(STEP, { maxItems: MAX_STEPS, minItems: 1 }) }),
  });
}

/**
 * The browser is outside of the sandbox, and there an agent must not reach the network of the
 * developer. A server of the sandbox is fine when it is open on this computer already. A page can
 * still lead to such an address, so this stops only the direct way.
 */
async function findAddress(
  text: string,
  { describe, sandbox, wall }: Pick<Workplace, 'describe' | 'sandbox' | 'wall'>,
): Promise<string> {
  if (sandbox === null) {
    return text;
  }
  const url = readUrl(text);
  if (!(await isInOwnNetwork(url.hostname))) {
    return url.href;
  }
  if (wall !== undefined) {
    throw new Error(
      `${url.hostname} is on this computer or in its network. A session in place opens only public pages.`,
    );
  }
  if (!LOCAL.test(normalizeHost(url.hostname))) {
    throw new Error(
      `${url.hostname} is in the network of the developer. A sandbox cannot reach it.`,
    );
  }
  const port = Number(url.port || (url.protocol === 'https:' ? '443' : '80'));
  const { sandbox: box } = await describe();
  const localPort = box?.machine.ports.find((one) => one.port === port)?.localPort;
  if (localPort === undefined) {
    throw new Error(
      `Port ${port} of the sandbox is not open on the computer of the developer. Start the server first. Then the developer opens it: they write /ports and choose it.`,
    );
  }
  url.port = String(localPort);
  return url.href;
}

/** A hosted browser would open its own localhost, and the agent would judge a wrong page. */
async function checkPublic(text: string): Promise<string> {
  const url = readUrl(text);
  if (await isInOwnNetwork(url.hostname)) {
    throw new Error(
      `${url.hostname} is only on this computer or in its network, and this browser runs at a service on the internet. The developer can choose a browser on this computer with: udon init`,
    );
  }
  return url.href;
}

function readUrl(text: string): URL {
  const url = URL.parse(text);
  if (url === null || (url.protocol !== 'http:' && url.protocol !== 'https:')) {
    throw new Error(`"${text}" is no address of a web page. It starts with http:// or https://`);
  }
  return url;
}
