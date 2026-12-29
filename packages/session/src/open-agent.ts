import type { JobRecord } from '@udon/workspace';

import { createAgentTools } from './agent-tools.ts';
import type { AgentTools, WriterWork } from './agent-tools.ts';
import { DecisionDesk } from './decision-desk.ts';
import { Decisions } from './decisions.ts';
import type { FoundSession } from './earlier.ts';
import { Findings } from './findings.ts';
import type { OpenSessionOptions } from './options.ts';
import { openPi, Spending } from './pi.ts';
import type { OpenedPi } from './pi.ts';
import { listJobModels, ProjectFile, ProjectWork } from './project-jobs.ts';
import type { Workplace } from './workplace.ts';

export interface AgentParts {
  readonly found: FoundSession;
  readonly onEvent: OpenSessionOptions['onEvent'];
  readonly place: Workplace;
  readonly record: JobRecord;
}

export interface OpenedAgent
  extends OpenedPi, Pick<AgentTools, 'door' | 'memories' | 'outside' | 'readers'> {
  readonly desk: DecisionDesk;
  readonly findings: Findings;
  /** The agents that the project describes. */
  readonly jobs: ProjectWork;
  readonly spending: Spending;
  /** What an agent needs that writes a part of a fleet. */
  readonly writer: WriterWork;
}

/**
 * Opens the agent of a session, with the tools of its place and the one for its decisions. The
 * agents that watch it start here too.
 */
export async function openAgent(
  options: OpenSessionOptions,
  { found, onEvent, place, record }: AgentParts,
): Promise<OpenedAgent> {
  const { abilities, company, home, memory, onRecipe, providers, services } = options;
  const { conversation, model, row } = found;
  const decisions = new Decisions({ onEvent, record, row });
  const findings = new Findings();
  const file = await ProjectFile.open(row.repo, { dialog: onRecipe, home, place, record });
  const own = describeOwn(options, place, row.repo);
  const writer = { ...own, place, record, sessionId: row.id };
  const { tools, ...opened } = await createAgentTools(writer, {
    abilities,
    company,
    decisions,
    findings,
    fleet: {
      file,
      isThere: () => onRecipe?.isThere?.() === true,
      mode: options.startFleet ?? 'auto',
    },
    memory,
    services,
  });
  const { pi, route } = await openPi({
    ...own,
    conversation,
    folder: place.folder,
    gateway: opened.gateway,
    later: await listJobModels(row.repo),
    memory: await opened.memories.describe(),
    model,
    onEvent,
    tools,
  });
  opened.readers.connect(pi);
  const jobs = await ProjectWork.open({
    dialog: onRecipe,
    file,
    home,
    onEvent,
    pi,
    providers,
    record,
    repo: row.repo,
    watchWait: options.watchWait,
  });
  opened.gateway.addTeam(await jobs.allowServices());
  return {
    ...opened,
    desk: new DecisionDesk(pi, decisions, { ...writer, memories: opened.memories, model }),
    findings,
    jobs,
    pi,
    route,
    spending: own.spending,
    writer,
  };
}

/** What each agent of the session has in common. */
function describeOwn(
  options: OpenSessionOptions,
  { files, ownFolder }: Workplace,
  project: string,
): Pick<WriterWork, 'home' | 'mayGoOn' | 'permission' | 'project' | 'providers' | 'repo'> & {
  readonly spending: Spending;
} {
  const { home, mayGoOn, permission, providers } = options;
  return {
    home,
    mayGoOn,
    permission: permission && { ...permission, onlyServices: files !== undefined },
    project,
    providers,
    repo: ownFolder,
    spending: new Spending(options),
  };
}
