import { searchCatalog } from '@earendil-works/pi-codemode/discovery';
import type { DiscoveryTool } from '@earendil-works/pi-codemode/discovery';
import { createMcpExtension } from '@earendil-works/pi-coding-agent';
import type {
  ExtensionAPI,
  ExtensionFactory,
  ExtensionToolContext,
  McpServerConfig,
  ToolInfo,
} from '@earendil-works/pi-coding-agent';
import { mcpNamespace } from '@earendil-works/pi-mcp';
import { listServices, readConfig } from '@udon/config';
import type { Service } from '@udon/config';
import { Type } from 'typebox';

import { answerFromOutside } from './ability-answer.ts';

const {
  Object: object,
  Optional: optional,
  Record: record,
  String: string,
  Unknown: unknown,
} = Type;

/** Pi names this tool to the model where it lists the services. */
const NAME = 'tool_search';
const MAX_FOUND = 6;
/** A program of the developer starts outside of the project, so it hears here where the project is. */
const PROJECT_DIR = 'UDON_PROJECT_DIR';
const HELP =
  'Reaches the services that the developer connected, for example an issue tracker or a wiki. Their tools are not in your list, because they would fill it. First give "find" with what you want to do: it gives the tools that fit, with their arguments. Then give "call" with the name of one, and "args". Call a tool that you know already without a search.';

export interface GatewayOptions {
  /** The folder with the personal file. The services of the developer start here. */
  readonly home: string;
  /** Where the services of the project start. It is on the computer of the developer. */
  readonly folder: string;
  /** No service starts, and the agent has no tool for them. */
  readonly isClosed: boolean;
}

/** A service as Pi has it. */
interface Registered {
  readonly name: string;
  readonly server: McpServerConfig;
}

/**
 * One tool in front of all services. A service with a command runs on the computer of the developer,
 * also when the agent works in a sandbox: the developer chose the program, and wants it there too.
 * It starts outside of the project, because many programs load code from the folder where they start,
 * and an agent in a sandbox can write there.
 *
 * A model that gets every tool of every service pays for them in each request, so the agent gets only
 * those that it looks for. Pi has a mode for this too, but it adds tools in the middle of a turn, and
 * the Claude bridge does not give such tools to the model.
 */
export class Gateway {
  readonly #options: GatewayOptions;
  readonly #registered = new Map<string, Registered>();
  #hasTool = false;
  #own: readonly Service[] = [];
  #team: readonly Service[] = [];
  #pi: ExtensionAPI | undefined;

  public constructor(options: GatewayOptions) {
    this.#options = options;
  }

  /** The gateway comes first, so Pi knows the services when it connects them. */
  public get extensions(): readonly ExtensionFactory[] {
    return [this.#watch, createMcpExtension({ loadConfig: () => ({ errors: [], servers: [] }) })];
  }

  /** The services of the project, after a yes of the developer. */
  public addTeam(services: readonly Service[]): void {
    this.#team = services;
    this.#register();
  }

  /** The service says itself that a tool only reads, so this counts only for one of the developer. */
  public onlyReads(tool: string): boolean {
    const found = this.#listTools().find(({ name }) => name === tool);
    const isOwn = this.#own.some(({ name }) => mcpNamespace(name) === found?.namespace?.name);
    return isOwn && found?.annotations?.readOnlyHint === true;
  }

  readonly #watch: ExtensionFactory = async (pi) => {
    this.#pi = pi;
    await this.#readOwn();
    pi.on('before_agent_start', async () => {
      // The developer can connect one while the session is open.
      await this.#readOwn();
    });
  };

  /** Without a service, the agent has no tool for them. */
  #addTool(): void {
    this.#pi?.registerTool({
      description: HELP,
      execute: async (...[, input, signal, , context]) => this.#answer(input, signal, context),
      exposure: 'model-only',
      label: 'Services',
      name: NAME,
      parameters: object({
        args: optional(record(string(), unknown(), { description: 'The arguments for "call"' })),
        call: optional(string({ description: 'The whole name of one tool' })),
        find: optional(string({ description: 'What you want to do, in a few words' })),
      }),
      reachesTools: ({ call }) => (typeof call === 'string' ? [call] : 'all'),
    });
  }

  async #readOwn(): Promise<void> {
    try {
      const { services } = await readConfig(this.#options.home);
      this.#own = listServices(services);
    } catch {
      // The start of a session names a mistake in the file. Until then, the old services stay.
    }
    this.#register();
  }

  /** The developer wins when both files have the same name. */
  #listServers(): ReadonlyMap<string, Registered> {
    const { folder, home, isClosed } = this.#options;
    if (isClosed) {
      return new Map();
    }
    const all = [
      ...this.#team.map((service) => ({ folder, service })),
      ...this.#own.map((service) => ({ folder: home, service })),
    ];
    // Pi fills in what stands behind a "$".
    const project = { [PROJECT_DIR]: folder.replaceAll('$', '$$$$') };
    return new Map(
      all.map(({ folder: start, service }) => [
        mcpNamespace(service.name),
        { name: service.name, server: toServer(service, start, project) },
      ]),
    );
  }

  #register(): void {
    const next = this.#listServers();
    if (next.size > 0 && !this.#hasTool) {
      this.#hasTool = true;
      this.#addTool();
    }
    for (const [key, { name }] of this.#registered) {
      if (!next.has(key)) {
        this.#pi?.unregisterMcpServer(name);
        this.#registered.delete(key);
      }
    }
    for (const [key, registered] of next) {
      if (!Bun.deepEquals(this.#registered.get(key), registered)) {
        this.#pi?.registerMcpServer(registered.name, registered.server);
        this.#registered.set(key, registered);
      }
    }
  }

  #listTools(): readonly ToolInfo[] {
    return (this.#pi?.getAllTools() ?? []).filter(({ exposure }) => exposure === 'deferred');
  }

  async #answer(
    { args = {}, call, find }: { args?: object; call?: string; find?: string },
    signal: AbortSignal | undefined,
    context: ExtensionToolContext,
  ): Promise<ReturnType<typeof answerFromOutside>> {
    if (call === undefined) {
      return answerFromOutside({ images: [], text: this.#find(find ?? '') });
    }
    if (!this.#listTools().some(({ name }) => name === call)) {
      throw new Error(`There is no tool "${call}". Look with "find" first.${this.#nameSilent()}`);
    }
    const { isError, result } = await context.executeTool(call, args, {
      ...(signal !== undefined && { signal }),
    });
    const text = result.content.flatMap((part) => (part.type === 'text' ? [part.text] : []));
    if (isError) {
      throw new Error(text.join('\n'));
    }
    return answerFromOutside({
      images: result.content.flatMap((part) =>
        part.type === 'image' ? [{ data: part.data, mimeType: part.mimeType }] : [],
      ),
      text: text.join('\n'),
    });
  }

  #find(words: string): string {
    const tools = this.#listTools();
    const namespaces = new Map(
      tools.flatMap(({ namespace }) =>
        namespace === undefined ? [] : [[namespace.name, namespace]],
      ),
    );
    const catalog = {
      namespaces: [...namespaces.values()],
      tools: tools.map((tool) => toFindable(tool)),
    };
    const found = searchCatalog(catalog, words, MAX_FOUND);
    const texts = found.map(
      ({ description, inputSchema, name }) =>
        `## ${name}\n${description}\nArguments: ${JSON.stringify(inputSchema)}`,
    );
    const text = texts.length === 0 ? 'No tool fits. Try other words.' : texts.join('\n\n');
    return `${text}${this.#nameSilent()}`;
  }

  /** The agent cannot sign in, so it has to tell the developer. */
  #nameSilent(): string {
    const there = new Set(this.#listTools().map(({ namespace }) => namespace?.name));
    const silent = [...this.#registered]
      .filter(([key]) => !there.has(key))
      .map(([, { name }]) => name);
    return silent.length === 0
      ? ''
      : `\n\nNot connected now: ${silent.join(', ')}. When you need one of them, ask the developer to open /mcp and sign in.`;
  }
}

function toFindable({ description, name, namespace, parameters }: ToolInfo): DiscoveryTool {
  const tool = { description, inputSchema: { ...parameters }, name };
  return namespace === undefined ? tool : { ...tool, namespace: namespace.name };
}

function toServer(
  { place }: Service,
  folder: string,
  project: Readonly<Record<string, string>>,
): McpServerConfig {
  if ('url' in place) {
    const { headers, url } = { headers: undefined, ...place };
    return { exposure: 'deferred', url, ...(headers !== undefined && { headers }) };
  }
  const { args, command, env } = place;
  return {
    command,
    cwd: folder,
    env: { ...env, ...project },
    exposure: 'deferred',
    ...(args !== undefined && { args }),
  };
}
