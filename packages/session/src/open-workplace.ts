import { exists, rm } from 'node:fs/promises';

import { findProject, refuseHome } from '@udon/workspace';
import type { Holds, JobPlace, JobRecord, SessionRow } from '@udon/workspace';

import { findProvider } from './find-provider.ts';
import { checkWall, findState, isOnThisComputer, NO_SANDBOX } from './job-places.ts';
import { noteRecipe, tellLostRecipe } from './known-recipe.ts';
import { checkOldPlace, describeMove, dropOldPlace, orRest } from './move.ts';
import type { OpenSessionOptions } from './options.ts';
import { openOwnCopy, openOwnPlace } from './own-place.ts';
import { RecipeGate } from './recipe-gate.ts';
import { openSandboxPlace } from './workplace.ts';
import type { Workplace } from './workplace.ts';

export interface WorkplaceNeeds {
  readonly onEvent: OpenSessionOptions['onEvent'];
  readonly record: JobRecord;
  readonly row: SessionRow;
  /** Keeps the folder until the session ends. */
  readonly holds: Holds;
}

/**
 * Two agents must not work in one folder. The first session gets the folder of the developer, and
 * another one in a sandbox gets a copy. An earlier session stays where it was, or it moves.
 */
export async function openWorkplace(
  options: OpenSessionOptions,
  needs: WorkplaceNeeds,
): Promise<Workplace> {
  const { record, row } = needs;
  const project = await findProject(row.repo);
  const isEarlier = record.findSession(row.id) !== null;
  return options.startsAway === true && !isEarlier
    ? openAway(options, needs, project)
    : openHere(options, needs, { isEarlier, project });
}

async function openHere(
  options: OpenSessionOptions,
  needs: WorkplaceNeeds,
  { isEarlier, project }: { readonly isEarlier: boolean; readonly project: string },
): Promise<Workplace> {
  const { home, moveTo, sandbox = NO_SANDBOX } = options;
  const { holds, record, row } = needs;
  const { provider, saved } = await findEarlierPlace(home, needs, project);
  const now = isEarlier ? provider : sandbox;
  const wanted = saved?.folder ?? project;
  const place = { isLocked: await holds.takeFolder(wanted), project, saved, wanted };
  if (!isEarlier || moveTo === undefined || moveTo.place === now) {
    return openPlace(options, needs, { ...place, name: now });
  }
  const old = await checkOldPlace(options, { job: saved, sessionId: row.id }, moveTo);
  // The record of the files stays, so the new sandbox gets all of them.
  const nextJob = saved === null ? null : { ...saved, provider: moveTo.place, sandbox: '' };
  const next = await orRest(old, async () =>
    openPlace(options, needs, { ...place, name: moveTo.place, saved: nextJob }),
  );
  if (next.sandbox === null) {
    record.saveJob(row.id, { folder: wanted, provider: moveTo.place, sandbox: '' });
  } else {
    next.keep();
  }
  await dropOldPlace(old, needs.onEvent);
  return { ...next, notice: describeMove(now, next) };
}

/** Nobody looks at the new session, so the folder of the project stays free for the developer. */
async function openAway(
  options: OpenSessionOptions,
  needs: WorkplaceNeeds,
  project: string,
): Promise<Workplace> {
  const { sandbox: name = NO_SANDBOX } = options;
  return isOnThisComputer(name)
    ? openOwnCopy(options, needs, { name, project })
    : openPlace(options, needs, { isLocked: false, name, project, saved: null, wanted: project });
}

interface Wanted {
  readonly name: string;
  readonly project: string;
  readonly saved: JobPlace | null;
  /** The folder of the session, when nobody else has it. */
  readonly wanted: string;
  readonly isLocked: boolean;
}

async function openPlace(
  options: OpenSessionOptions,
  needs: WorkplaceNeeds,
  place: Wanted,
): Promise<Workplace> {
  checkWall(options.needsWall, place.name);
  return isOnThisComputer(place.name)
    ? openOwnPlace(options, needs, place)
    : openSandbox(options, needs, place);
}

async function openSandbox(
  { home, onRecipe, onRemote, onStep, sandboxes }: OpenSessionOptions,
  { onEvent, record, row }: WorkplaceNeeds,
  { isLocked, name, project, saved, wanted }: Wanted,
): Promise<Workplace> {
  if (saved !== null && !isLocked) {
    throw new Error(`Another session works in ${wanted}. Close it first.`);
  }
  await refuseHome(project, home);
  const provider = await findProvider({ ask: onRemote, name, project, record, sandboxes });
  await noteRecipe(record, project);
  const gate = new RecipeGate({
    dialog: onRecipe,
    onNews: (news) => {
      onEvent({ ...news, type: 'environment' });
    },
    project,
    record,
  });
  await gate.hideEarlier();
  const place = await openSandboxPlace({
    folder: isLocked ? wanted : undefined,
    gate,
    home,
    isTrusted: record.isTrusted(project),
    onEvent,
    onStep,
    project,
    provider,
    record,
    saved,
    sessionId: row.id,
  });
  if (place.prepare !== undefined) {
    await tellLostRecipe(record, project, onEvent);
  }
  return place;
}

async function findEarlierPlace(
  home: string,
  { record, row }: WorkplaceNeeds,
  project: string,
): Promise<{ readonly provider: string; readonly saved: JobPlace | null }> {
  const saved = record.findJob(row.id);
  const provider = saved?.provider ?? NO_SANDBOX;
  if (saved === null || saved.folder === project || (await exists(saved.folder))) {
    return { provider, saved };
  }
  // Udon deleted the old copy. Its record would take all files for deleted ones.
  await rm(findState(home, row.id), { force: true, recursive: true });
  return { provider, saved: null };
}
