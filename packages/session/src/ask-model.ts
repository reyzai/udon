import type { Api, Model } from '@earendil-works/pi-ai';
import type { AgentSession } from '@earendil-works/pi-coding-agent';
import type { Usage } from '@udon/events';

import { countBeside } from './spending.ts';
import { addUsage, readText, toUsage } from './translate.ts';

export interface ModelQuestion {
  readonly systemPrompt: string;
  readonly content: string;
  /** How much the model thinks first. Missing for a quick answer. */
  readonly reasoning?: 'medium';
  readonly signal: AbortSignal;
  readonly timeoutMs: number;
}

/** The text of the model, or why there is none. */
export type Reply =
  | { readonly failure: 'error'; readonly reason: string }
  | { readonly failure: 'timeout' }
  | { readonly text: string };

/** Pi counts only what is in the conversation. */
const spent = new WeakMap<AgentSession, Usage>();

/** What the session and these others used, with all questions beside the conversation, for example those of the watchers. */
export function readSpent(pi: AgentSession, others: readonly Usage[]): Usage {
  return addUsage([toUsage(pi.getSessionStats()), ...readBeside(pi), ...others]);
}

function readBeside(pi: AgentSession): readonly Usage[] {
  const used = spent.get(pi);
  return used === undefined ? [] : [used];
}

/**
 * Asks a model something about the session. The conversation does not get it.
 * Gives nothing after a failure, because the developer can work without this answer.
 */
export async function askModel(
  pi: AgentSession,
  model: Model<Api>,
  question: ModelQuestion,
): Promise<string | undefined> {
  const reply = await askForReply(pi, model, question);
  return 'text' in reply ? reply.text : undefined;
}

/** The same as `askModel`, for those who tell the developer why there is no answer. */
export async function askForReply(
  pi: AgentSession,
  model: Model<Api>,
  { content, reasoning, signal, systemPrompt, timeoutMs }: ModelQuestion,
): Promise<Reply> {
  const timeout = AbortSignal.timeout(timeoutMs);
  const fail = (reason: string): Reply =>
    timeout.aborted ? { failure: 'timeout' } : { failure: 'error', reason };
  try {
    const answer = await pi.modelRuntime.completeSimple(
      model,
      { messages: [{ content, role: 'user', timestamp: Date.now() }], systemPrompt },
      // Without a cache, the Claude bridge keeps this call out of the conversation.
      {
        cacheRetention: 'none',
        ...(reasoning !== undefined && { reasoning }),
        signal: AbortSignal.any([signal, timeout]),
      },
    );
    const { cacheRead, cacheWrite, cost, input, output } = answer.usage;
    const used = {
      cachedTokens: cacheRead,
      dollars: cost.total,
      inputTokens: input + cacheWrite,
      outputTokens: output,
    };
    countBeside(pi, answer);
    spent.set(pi, addUsage([...readBeside(pi), used]));
    return answer.stopReason === 'stop'
      ? { text: readText(answer) }
      : fail(answer.errorMessage ?? `it ended with "${answer.stopReason}"`);
  } catch (error) {
    return fail(error instanceof Error ? error.message : String(error));
  }
}
