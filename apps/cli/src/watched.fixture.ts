import type { FakeStep } from '@udon/model-fake';

import type { Desk } from './desk.fixture.ts';

const ENTER = '\r';
const CONTROL_R = '\u0012';
export const JOBS = `jobs:
  build:
  security:
    watch: build
    look-for: No command deletes data.
`;
/** Stands above the notes that the agent gets. */
export const NOTES = 'Other agents watch your work for the developer.';

/** Gives the agent a job in a project where the developer allows the watchers. */
export async function startWatched(
  desk: Desk,
  answers: readonly FakeStep[],
  jobs = JOBS,
): ReturnType<Desk['open']> {
  await desk.file('.udon/config.yaml').write(jobs);
  const screen = await desk.open(answers);
  await screen.waitFor('What should we make?');
  await screen.press(`do it${ENTER}`);
  await screen.waitFor('Let these agents watch the work?');
  await screen.press(CONTROL_R);
  await screen.waitFor('Watching the work: security');
  return screen;
}
