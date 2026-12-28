import type { AgentSession, ExtensionAPI, ExtensionFactory } from '@earendil-works/pi-coding-agent';
import type { CallQuestion, Mode } from '@udon/events';
import { z } from 'zod';

import { createAutoMode, isHarmless } from './auto-mode.ts';
import type { Gateway } from './gateway.ts';
import { describeOutside, isService } from './outside-call.ts';
import { waitBeforeCalls } from './wait-before-calls.ts';

/** Who decides about the steps of an agent. */
export interface Permission {
  /** The developer can change it while the agent works. */
  readonly readMode: () => Mode;
  /** A sandbox holds all other steps, and the files in it are a copy. */
  readonly onlyServices?: boolean;
  /** Gives false when nobody is there to answer. */
  readonly ask: (question: CallQuestion, signal: AbortSignal | undefined) => Promise<boolean>;
}

const NO =
  'The developer said no to this step, or nobody was there to answer. It did not run. Do not try it in another way. Ask the developer what they want, or go on with something else.';
/** Each tool has its own, and nothing else fits, so the developer sees what really runs. */
const CALLS = {
  bash: z
    .strictObject({ command: z.string(), timeout: z.number().optional() })
    .transform(({ command }) => ({ lines: [], target: command })),
  edit: z
    .strictObject({
      edits: z.array(z.strictObject({ newText: z.string(), oldText: z.string() })),
      path: z.string(),
    })
    .transform(({ edits, path }) => ({
      lines: edits.flatMap(({ newText, oldText }) => [
        ...sign('-', oldText),
        ...sign('+', newText),
      ]),
      target: path,
    })),
  write: z
    .strictObject({ content: z.string(), path: z.string() })
    .transform(({ content, path }) => ({ lines: sign('+', content), target: path })),
};

export interface GuardOptions {
  readonly mayGoOn?: (() => Promise<boolean>) | undefined;
  readonly gateway?: Pick<Gateway, 'onlyReads'> | undefined;
  readonly permission?: Permission | undefined;
}

/** Stands between an agent and its tools. */
export class CallGuard {
  readonly #options: GuardOptions;
  #pi: AgentSession | undefined;

  public constructor(options: GuardOptions) {
    this.#options = options;
  }

  public connect(pi: AgentSession): void {
    this.#pi = pi;
  }

  public readonly watch: ExtensionFactory = async (pi) => {
    const { gateway, mayGoOn, permission } = this.#options;
    await waitBeforeCalls(mayGoOn)(pi);
    if (permission === undefined) {
      return;
    }
    const isFree = (tool: string): boolean =>
      (permission.onlyServices === true && !isService(tool)) || gateway?.onlyReads(tool) === true;
    askFirst(pi, permission, isFree);
    await createAutoMode({
      findSession: () => this.#pi,
      isOn: (tool) => permission.readMode() === 'auto' && !isFree(tool),
    })(pi);
  };
}

function askFirst(
  pi: ExtensionAPI,
  { ask, readMode }: Permission,
  isFree: (tool: string) => boolean,
): void {
  pi.on('tool_call', async ({ input, toolName }, { cwd, signal }) => {
    const question =
      readMode() === 'manual' && !isFree(toolName) ? describeCall(toolName, input) : undefined;
    if (question === undefined) {
      return {};
    }
    const mayRun =
      (question.tool === 'bash' && isHarmless(question.target, cwd)) ||
      (await ask(question, signal));
    return mayRun ? {} : { block: true, reason: NO };
  });
}

/** Gives nothing for a tool that only reads, or that changes only what belongs to Udon. */
function describeCall(tool: string, input: unknown): CallQuestion | undefined {
  if (tool !== 'bash' && tool !== 'edit' && tool !== 'write') {
    return describeOutside(tool, input);
  }
  const { data } = CALLS[tool].safeParse(input);
  // The developer sees all of a call that has another form.
  return data === undefined
    ? { lines: [], target: JSON.stringify(input), tool }
    : { ...data, tool };
}

function sign(mark: string, text: string): readonly string[] {
  return text === '' ? [] : text.split('\n').map((line) => `${mark}${line}`);
}
