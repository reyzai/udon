import { createTools } from './commands.ts';
import type { ToolOptions } from './commands.ts';
import { addDecisions } from './decision-tool.ts';
import type { Decisions } from './decisions.ts';
import type { Findings } from './findings.ts';
import { openFleetTools } from './fleet-tools.ts';
import type { FleetDesk, FleetTools } from './fleet-tools.ts';
import { openMemories } from './memory-tools.ts';
import type { MemoriesOptions, MemoryMode, OpenedMemories } from './memory-tools.ts';
import { Gateway, Outside } from './outside.ts';
import type { Abilities } from './outside.ts';
import type { PiOptions } from './pi.ts';
import { Readers } from './readers.ts';
import { createSearchTool } from './search-tool.ts';

/** The agent of a session keeps what it reads, so it gets less at once than a reader. */
const MAX_SEARCH_CHARS = 24_000;

/** What an agent needs that writes a part of a fleet. */
export type WriterWork = Pick<
  PiOptions,
  'home' | 'mayGoOn' | 'permission' | 'project' | 'providers' | 'repo' | 'spending'
> &
  ToolOptions;

export interface AgentDesk extends Pick<MemoriesOptions, 'company'> {
  readonly abilities: Abilities | undefined;
  readonly decisions: Decisions;
  readonly findings: Findings;
  readonly memory: MemoryMode | undefined;
  readonly fleet: FleetDesk;
  readonly services?: 'none' | undefined;
}

export interface AgentTools extends Pick<OpenedMemories, 'memories'>, Pick<FleetTools, 'door'> {
  /** The services that the agent reaches over MCP. */
  readonly gateway: Gateway;
  /** The web, a browser and the computer. It closes what the agent opened there. */
  readonly outside: Outside;
  /** The cheap agents that look something up for the agent. */
  readonly readers: Readers;
  readonly tools: ReturnType<typeof addDecisions>;
}

/** The tools of the place of a session, and those with which its agent talks to the developer. */
export async function createAgentTools(
  work: WriterWork,
  { abilities, company, decisions, findings, memory = 'auto', fleet, services }: AgentDesk,
): Promise<AgentTools> {
  const { memories, tools: memoryTools } = await openMemories({
    ...work,
    company,
    decisions,
    mode: memory,
  });
  const { door, tools: fleetTools } = openFleetTools(fleet);
  const outside = new Outside(work, abilities);
  const gateway = new Gateway({
    // The folder of a sandbox does not exist on the computer of the developer.
    folder: work.place.sandbox === null ? work.place.folder : work.repo,
    home: work.home,
    isClosed: services === 'none',
  });
  const readers = new Readers(work);
  const tools = [
    ...addDecisions(createTools(work), decisions, work.place),
    findings.tool,
    readers.tool,
    createSearchTool(work.place, MAX_SEARCH_CHARS),
    ...fleetTools,
    ...memoryTools,
    ...outside.tools,
  ];
  return { door, gateway, memories, outside, readers, tools };
}
