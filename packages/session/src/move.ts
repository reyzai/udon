import { IN_PLACE, WorkLeftError } from '@udon/events';
import type { Sandbox } from '@udon/provider-api';
import { hasOpenQuestions, hasSandboxWork, listSandboxWork } from '@udon/workspace';
import type { JobPlace } from '@udon/workspace';

import { findState } from './job-places.ts';
import type { Move, OpenSessionOptions } from './options.ts';
import type { Workplace } from './workplace.ts';

/** Gives the sandbox that can go after the move. Throws when the session has to stay. */
export async function checkOldPlace(
  { home, onStep, sandboxes }: Pick<OpenSessionOptions, 'home' | 'onStep' | 'sandboxes'>,
  { job, sessionId }: { readonly job: JobPlace | null; readonly sessionId: string },
  { dropsWork = false }: Move,
): Promise<Sandbox | undefined> {
  if (job === null || job.sandbox === '') {
    return undefined;
  }
  onStep?.('checks');
  const state = findState(home, sessionId);
  if (await hasOpenQuestions(state)) {
    throw new Error(
      'Files wait for you, so the session stays there. Settle them first: /questions',
    );
  }
  const provider = sandboxes.find(({ name }) => name === job.provider);
  if (provider === undefined) {
    throw new Error(`Udon does not know the sandbox "${job.provider}".`);
  }
  const sandbox = await provider.reopen(job.sandbox);
  if (sandbox === undefined || dropsWork) {
    return sandbox;
  }
  const place = { folder: job.folder, state };
  if (await hasSandboxWork(place, sandbox)) {
    const files = await listSandboxWork(place, sandbox);
    await sandbox.suspend();
    throw new WorkLeftError(files);
  }
  return sandbox;
}

/** The session stays in its old place when the new one does not open. Nobody works there for now. */
export async function orRest<T>(old: Sandbox | undefined, open: () => Promise<T>): Promise<T> {
  try {
    return await open();
  } catch (error) {
    await old?.suspend();
    throw error;
  }
}

/** The session is in its new place already, so a failure here must not stop it. */
export async function dropOldPlace(
  old: Sandbox | undefined,
  onEvent: OpenSessionOptions['onEvent'],
): Promise<void> {
  try {
    await old?.destroy();
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    onEvent({ reason: `The old sandbox is still there: ${reason}`, type: 'sync_failed' });
  }
}

export function describeMove(from: string, { folder, sandbox }: Workplace): string {
  return `[Udon] The developer moved this session from "${from}". You work ${describePlace(sandbox)} now, in the folder ${folder}. Only the files of the project came along. Programs that ran, data in databases, packages, and files that git ignores did not. Look before you rely on them.\n\n`;
}

function describePlace(sandbox: string | null): string {
  if (sandbox === IN_PLACE) {
    return 'right on the computer of the developer, behind a wall';
  }
  return sandbox === null
    ? 'right on the computer of the developer, without a sandbox. Your commands have all their rights there'
    : `in the sandbox ${sandbox}`;
}
