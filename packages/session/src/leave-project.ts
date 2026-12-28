import path from 'node:path';

import { refuseHome, startCopy } from '@udon/workspace';
import type { JobRecord } from '@udon/workspace';

import { dropPart } from './drop-part.ts';
import { findCopies, findState } from './job-places.ts';

const START = '[Udon] The developer left, and you go on without them.';
const END = 'Udon moved this work to a copy. Go on from where you were.';

export interface LeaveOptions {
  readonly home: string;
  /** The copy keeps the place of the session, so a wall stays. */
  readonly place: string;
  readonly project: string;
  readonly record: JobRecord;
  readonly sessionId: string;
}

/** Gives the session a copy of its own from the next start on, and gives what the agent must know. */
export async function leaveProject({
  home,
  place,
  project,
  record,
  sessionId,
}: LeaveOptions): Promise<string> {
  const folder = await copyFor({ home, project, sessionId });
  record.saveJob(sessionId, { folder, provider: place, sandbox: '' });
  return `${START} From now on you work in ${folder}, a copy of the project with all of its files. Do not change anything in ${project} any more, because the developer works there. They bring your work over later. What you started in the background has stopped, and Udon did not run your last tool call. ${END}`;
}

/** Copies the project for one session, and gives the folder of the copy. */
export async function copyFor({
  home,
  project,
  sessionId,
}: Omit<LeaveOptions, 'place' | 'record'>): Promise<string> {
  await refuseHome(project, home);
  const folder = path.join(findCopies(home), sessionId, path.basename(project));
  await startCopy(project, { folder, state: findState(home, sessionId) });
  return folder;
}

/** Leaves out what Udon told the agent, because the developer did not write it. */
export function dropLeaveNotice(message: string): string {
  return dropPart(message, START, END);
}
