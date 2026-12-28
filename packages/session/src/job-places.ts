import path from 'node:path';

import { IN_PLACE } from '@udon/events';

/** The folder of a copy is in here. */
export function findCopies(home: string): string {
  return path.join(home, 'jobs');
}

/** The record of the files of one session. */
export function findState(home: string, sessionId: string): string {
  return path.join(home, 'state', 'files', sessionId);
}

/** The name for the folder of the developer itself, or for a copy of it, without a sandbox. */
export const NO_SANDBOX = 'none';

/** The session has the files of the developer, or a copy of them, and no machine of its own. */
export function isOnThisComputer(place: string): boolean {
  return place === NO_SANDBOX || place === IN_PLACE;
}

/** Throws when a session needs a wall, and its place has none. */
export function checkWall(needsWall: boolean | undefined, place: string): void {
  if (needsWall === true && place !== IN_PLACE) {
    throw new Error(
      `Only a session with --sandbox in-place can hold the network of its commands, and this one works in "${place}". So no agent started.`,
    );
  }
}
