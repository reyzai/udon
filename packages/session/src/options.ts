import type { Outcome, UdonEvent } from '@udon/events';
import type {
  CommandRunner,
  InPlaceFolder,
  InPlaceSandbox,
  ModelProvider,
  SandboxProvider,
  SharedMemoryStore,
} from '@udon/provider-api';
import type { ChangedFile, Delivery } from '@udon/workspace';

import type { Permission } from './call-guard.ts';
import type { CheckOrder } from './checks.ts';
import type { Place } from './describe-place.ts';
import type { AskRemote } from './find-provider.ts';
import type { Abilities } from './outside.ts';
import type { RecipeDialog } from './recipe-gate.ts';
import type { FileChoice } from './workplace.ts';

export type { CheckOrder } from './checks.ts';
export type { Abilities } from './outside.ts';
export type { Place } from './describe-place.ts';
export type { RecipeDialog } from './recipe-gate.ts';
export type { FileChoice } from './workplace.ts';

export interface Move {
  /** A sandbox provider, `in-place` or `none`. */
  readonly place: string;
  /** The developer knows what only the old sandbox has, and it can go. */
  readonly dropsWork?: boolean;
}

/** What Udon does until a session is open. On another computer, each step takes seconds. */
export type OpenStep = 'checks' | 'copies' | 'starts';

/** What the developer wants with a flow that waits. */
export type FlowOrder = GoOnOrder | { readonly kind: 'end' };

/** The job that waits is good, or the job that stopped has to end its work. */
export interface GoOnOrder {
  readonly kind: 'go-on';
  /** What Udon has to tell the agent first. */
  readonly notice?: string;
  /** What the developer has to tell it. */
  readonly said?: string;
}

/** What the developer wants to use at most, before Udon asks. */
export interface SpendingLimits {
  /** For one session, and only what an API key pays. */
  readonly dollars?: number | undefined;
  /** How much of the week of a subscription is used, in percent. All sessions share it. */
  readonly week?: number | undefined;
}

export interface OpenSessionOptions {
  /** The folder of the personal files, the plugins and the record. */
  readonly home: string;
  readonly repo: string;
  /** The id of a new session. The engine makes one when it is missing. */
  readonly newId?: string | undefined;
  /** `<provider>/<model>`. A resumed session keeps its own model when this is missing. */
  readonly model?: string | undefined;
  readonly providers: readonly ModelProvider[];
  /** Runs the commands of a session that works in the folder of the developer. */
  readonly runner: CommandRunner;
  readonly sandboxes: readonly SandboxProvider[];
  /**
   * The caller set limits that only the wall of `in-place` can hold. A session in another place then
   * does not open.
   */
  readonly needsWall?: boolean | undefined;
  /** Builds the wall of a session that works `in-place`. Throws when it cannot stand. */
  readonly openInPlace: (wanted: InPlaceFolder) => Promise<InPlaceSandbox>;
  /**
   * The sandbox provider for a new session. The session then works in a copy of the project. With
   * `in-place`, it works in `repo` itself, behind a wall.
   * Without it, the session works in `repo` itself. An earlier session stays where it was.
   */
  readonly sandbox?: string | undefined;
  /** Nobody looks at a new session, so it gets a copy of the project from the start. */
  readonly startsAway?: boolean | undefined;
  /** Moves an earlier session to another place. It stays where it is when this fails. */
  readonly moveTo?: Move | undefined;
  /** The id of a session, or `latest` for the last one in this repository. */
  readonly resume?: string | undefined;
  /** A second look at the work finds what the developer may have missed. It needs a screen that stays. */
  readonly hasSideNotes?: boolean | undefined;
  /** So many seconds the end of a turn waits for the agents that watch. */
  readonly watchWait: number;
  /** Checks the project in a clean sandbox after each turn that changed a file. It needs a screen that stays. */
  readonly hasChecks?: boolean | undefined;
  readonly onEvent: (event: UdonEvent) => void;
  /** Says what the developer waits for. The events come only when the session is open. */
  readonly onStep?: ((step: OpenStep) => void) | undefined;
  /**
   * Asks the developer before the first recipe of a project runs, and before a recipe gets their
   * secrets. Without it, the answer is no.
   */
  readonly onRecipe?: RecipeDialog;
  /** The agent waits for this before each tool call. False stops the call. */
  readonly mayGoOn?: (() => Promise<boolean>) | undefined;
  /**
   * Says which steps of the agents run. In a sandbox with a copy, it counts only for services,
   * because the sandbox holds the rest. Without it, all of them run.
   */
  readonly permission?: Permission | undefined;
  /** What the agent can reach outside of the project. Without it, only the project. */
  readonly abilities?: Abilities | undefined;
  /** `none` starts no MCP service, not of the developer and not of the project. */
  readonly services?: 'none' | undefined;
  /** The memory that a team shares. Missing when the developer named none. */
  readonly company?: SharedMemoryStore | undefined;
  /**
   * What Udon may do with memories: keep the words of the developer at once, always ask, or
   * nothing. `auto` when it is missing.
   */
  readonly memory?: 'ask' | 'auto' | 'none' | undefined;
  /**
   * When the agent of the chat starts a fleet for large work: when it decides so, only after a yes,
   * or never. `auto` when it is missing. `/fleet` always starts one.
   */
  readonly startFleet?: 'ask' | 'auto' | 'none' | undefined;
  /** Udon asks at these limits before it uses more. `none` or nothing for no limit. */
  readonly spending?: SpendingLimits | 'none' | undefined;
  /** Asks before the files of a project go to another computer for the first time. */
  readonly onRemote?: AskRemote | undefined;
}

/** At its end, a session stops what the agent left in the background, for example a server. */
export interface UdonSession extends AsyncDisposable {
  readonly id: string;
  /** Gives the agent a message and waits for the end of its turn. */
  readonly send: (message: string) => Promise<Outcome>;
  /**
   * Lets the jobs of the project go on. The message `/flow <request>` starts them. Settles when a
   * job needs the developer, or at the end. The `flow` events say how it goes.
   */
  readonly runFlow: (order: FlowOrder) => Promise<Outcome>;
  /**
   * Runs a command of the developer, also while the agent works. The `tool_started` and `tool_ended`
   * events show it, and the agent sees the output with its next message. `abort` stops it.
   */
  readonly runCommand: (command: string) => Promise<void>;
  /** Stops one agent of a fleet. The message `/fleet <request>` starts a fleet. */
  readonly stopPart: (name: string) => Promise<void>;
  /** Tells one agent of a fleet something, past the lead. Gives false when it is too late for that. */
  readonly tellPart: (name: string, message: string) => boolean;
  /** The jobs of a flow work now. */
  readonly isInFlow: () => boolean;
  /**
   * Gives the agent a message while it works. It reads the message after the step that runs now.
   * A small model answers at once, with a `quick_answer` event.
   * Gives false when the turn is already over. Then use `send`.
   */
  readonly steer: (message: string) => boolean;
  /** Takes back the messages that the agent has not read, for example after a stop. */
  readonly takeUnread: () => readonly string[];
  /** The conversation before this session was opened again. */
  readonly history: readonly UdonEvent[];
  /** Tells the agent to go on after a stop. */
  readonly resume: () => Promise<Outcome>;
  /**
   * The most logical next message of the developer, from a small model. The conversation does not get it.
   * Gives nothing when there is no clear one, or when the developer was faster.
   */
  readonly suggest: () => Promise<string | undefined>;
  /** The developer opened the note that a `side_note` event brought. It does not come again. */
  readonly readSideNote: () => void;
  /** The developer wants these decisions of a `decisions` event as they are. */
  readonly keepDecisions: (ids: readonly string[]) => void;
  /**
   * An agent of its own goes another way in a copy, and Udon brings the change. The `decisions`
   * events say how it goes. Rejects while the main agent works.
   */
  readonly changeDecision: (id: string, way: string) => Promise<void>;
  /** Stops the changes that run or wait. The files stay as they were. */
  readonly stopDecision: () => void;
  /**
   * Checks the project in a clean sandbox. The `check` events say how it goes, so this does not
   * wait for the end. Rejects with the reason when a check cannot start.
   */
  readonly check: (order: CheckOrder) => Promise<void>;
  /** Waits for the end of the check that runs, or that is about to start. */
  readonly waitForCheck: () => Promise<void>;
  /** Says which text a file gets that waits for the developer. */
  readonly settleFiles: (names: readonly string[], choice: FileChoice) => Promise<void>;
  /**
   * Finds the work that the project does not have yet, because the session works in a copy.
   * Gives nothing when it works in the project itself.
   */
  readonly prepareDelivery: () => Promise<Delivery | undefined>;
  /**
   * Every file that is different since the session started, no matter who changed it and how.
   * Gives nothing when no record of the files exists, because there is no sandbox.
   */
  readonly listChanges: () => Promise<readonly ChangedFile[] | undefined>;
  /** Asks the machine where the session works, so each answer is new. */
  readonly describePlace: () => Promise<Place>;
  /** Opens a server of the sandbox on this computer. Gives nothing when that is not possible. */
  readonly openPort: (port: number) => Promise<number | undefined>;
  /** Closes it on this computer. The server goes on in the sandbox. */
  readonly closePort: (port: number) => Promise<void>;
  /** Leaves the servers alone at the end, because the same session opens again at once. */
  readonly keepServers: () => void;
  /** Why Udon stopped the session without the developer. Missing after the next message. */
  readonly stopReason: string | undefined;
  /** Remembers that, for the next time that somebody opens the session. */
  readonly noteStop: (reason: string) => void;
  /** Remembers what the session does without a screen. Null when the developer came back. */
  readonly noteAway: (away: 'ready' | 'works' | null) => void;
  /** Takes one of the places for sessions without a screen. Gives nothing when all are taken. */
  readonly takeBackgroundPlace: (count: number) => Disposable | undefined;
  /**
   * Gives the session a copy of the project, where it works after the next start. Gives what the
   * agent must know then. Missing when the session does not work in the project itself.
   */
  readonly leaveProject: (() => Promise<string>) | undefined;
  /** Stops the turn and its commands. */
  readonly abort: () => Promise<void>;
}
