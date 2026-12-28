import type { CallQuestion, Mode, Outcome, UdonEvent } from '@udon/events';

import type { Dialog } from './dialog.ts';
import type { SharingBackend } from './guest.ts';
import type { MemoryBackend } from './memories-panel.ts';
import type { DropBackend } from './message-input.ts';
import type { OpenOptions } from './open-options.ts';
import type { SetupBackend } from './open-setup.ts';
import type { RecipeQuestion } from './recipe-dialog.ts';
import type { ServiceBackend } from './service-backend.ts';

export type { RecipeDialog, RecipeQuestion } from './recipe-dialog.ts';
export type { Choice, Dialog, Question } from './dialog.ts';
export type { Move, OpenOptions, OpenStep } from './open-options.ts';

/** How much there is, and how much of it is free. In bytes. */
export interface Space {
  readonly free: number;
  readonly total: number;
}

export interface OpenPort {
  readonly port: number;
  readonly program?: string;
  /** Where it is on this computer. Missing until the developer opens it. */
  readonly localPort?: number;
}

export interface Machine {
  readonly system?: string;
  readonly cpus?: number;
  /** How busy all cores together are, from 0 to 100. */
  readonly cpuPercent?: number;
  readonly memory?: Space;
  readonly disk?: Space;
  readonly ports: readonly OpenPort[];
}

/** Where a session works. It has no sandbox when it works in the folder of the developer. */
export interface Place {
  readonly folder: string;
  /** A wall holds the agent in this folder. */
  readonly hasWall?: boolean;
  readonly sandbox?: {
    readonly name: string;
    /** The folder as the agent knows it. */
    readonly folder: string;
    readonly isOnSharedMachine: boolean;
    readonly machine: Machine;
  };
}

/** What a session in a copy did, and the project does not have yet. */
export interface ChangedFile {
  readonly path: string;
  readonly kind: 'changed' | 'deleted' | 'new';
  /** Gives lines with a sign and a number, for example `+12 text`. */
  readonly readDifference: () => Promise<readonly string[]>;
}

export interface Delivery {
  readonly files: readonly ChangedFile[];
  /** Both sides changed these. The project keeps its own text. */
  readonly apart: readonly string[];
  /** Writes the files into the project. Gives those that it left out. */
  readonly bring: () => Promise<readonly string[]>;
}

/** What happens with a flow that waits. */
export type FlowOrder = { readonly kind: 'end' } | { readonly kind: 'go-on' };

/** A session of the engine. */
export interface Conversation {
  readonly id: string;
  /** What was said before the session was opened again. */
  readonly history: readonly UdonEvent[];
  /** The agent works already, because the session went on without a screen. */
  readonly isWorking: boolean;
  /** Messages from before that the agent has not read. */
  readonly waiting: readonly { readonly answer: UdonEvent | undefined; readonly text: string }[];
  /** Why Udon stopped the session without the developer. */
  readonly stopReason: string | undefined;
  /** Waits for the end of the turn that runs now. */
  readonly waitForTurn: () => Promise<Outcome>;
  /** What the agents may do without the developer from now on. */
  readonly setMode: (mode: Mode) => Promise<void>;
  readonly send: (message: string) => Promise<Outcome>;
  /** Settles when a job needs the developer, or at the end. The `flow` events say how it goes. */
  readonly runFlow: (order: FlowOrder) => Promise<Outcome>;
  /** Runs a command of the developer, also while the agent works. The agent sees the output later. */
  readonly runCommand: (command: string) => Promise<void>;
  /** Stops one agent of a fleet. */
  readonly stopPart: (name: string) => Promise<void>;
  /** Tells one agent of a fleet something. Gives false when it is too late for that. */
  readonly tellPart: (name: string, message: string) => Promise<boolean>;
  /** A `quick_answer` event can follow. Gives false when the turn is already over. */
  readonly steer: (message: string) => Promise<boolean>;
  /** Takes back the messages that the agent has not read. */
  readonly takeUnread: () => Promise<readonly string[]>;
  /** The most logical next message of the developer. Gives nothing when there is no clear one. */
  readonly suggest: () => Promise<string | undefined>;
  /** The developer opened the note of a `side_note` event. */
  readonly readSideNote: () => Promise<void>;
  /** The developer wants these decisions as they are. */
  readonly keepDecisions: (ids: readonly string[]) => Promise<void>;
  /** An agent goes another way. The `decisions` events say how it goes. */
  readonly changeDecision: (id: string, way: string) => Promise<void>;
  readonly stopDecision: () => Promise<void>;
  /** Checks the project in a clean sandbox. The `check` events say how it goes. `look` only finds out if the last one is old. */
  readonly check: (order: 'look' | 'run' | 'stop') => Promise<void>;
  /** Says which text a file gets that waits for the developer. */
  readonly settleFiles: (names: readonly string[], choice: 'agent' | 'developer') => Promise<void>;
  /** Gives nothing when the session works in the project itself. */
  readonly listChanges: () => Promise<readonly ChangedFile[] | undefined>;
  readonly prepareDelivery: () => Promise<Delivery | undefined>;
  readonly describePlace: () => Promise<Place>;
  /** Opens a server of the sandbox on this computer. Gives nothing when that is not possible. */
  readonly openPort: (port: number) => Promise<number | undefined>;
  /** Closes it on this computer. The server goes on in the sandbox. */
  readonly closePort: (port: number) => Promise<void>;
  readonly abort: () => Promise<void>;
  /** Goes on with another model. The servers of the agent go on too. */
  readonly changeModel: (model: string) => Promise<void>;
  /** Stops the work. */
  readonly close: () => Promise<void>;
  /** Leaves the session. It goes on while the agent works, and then it closes. Gives true when it goes on. */
  readonly leave: () => Promise<boolean>;
  /** Settles when the engine has gone, also when it broke. */
  readonly ended: Promise<unknown>;
}

/** A place where a session can work. */
export interface KnownPlace {
  readonly id: string;
  readonly name: string;
  /** Without a wall, the agent has all rights of the developer. */
  readonly hasWall: boolean;
  /** The session works here now, or it starts here. */
  readonly isHere: boolean;
  /** It is another computer, so the files of the project leave this one. */
  readonly isRemote: boolean;
  readonly state: 'missing' | 'off' | 'ready' | 'unconnected';
  /** What the developer does when it is missing or off. */
  readonly help?: string;
}

/** What an agent without a screen wants to do next. It waits for the answer. */
export type AwayQuestion =
  | { readonly call: CallQuestion; readonly id: string; readonly kind: 'call' }
  | { readonly id: string; readonly kind: 'spending'; readonly spending: RecipeQuestion };

export interface EarlierSession {
  readonly id: string;
  /** Its name, else the first message. */
  readonly title: string;
  /** All that was said, to search in. */
  readonly text: string;
  readonly usedAt: Date;
  readonly model: string | undefined;
  /** The project, as a person reads it. */
  readonly folder: string;
  /** Null when it has none. */
  readonly sandbox: string | null;
  /** Without a sandbox, it works in a copy of the project. */
  readonly isCopy: boolean;
  /** Only with the state `asks`. */
  readonly question?: AwayQuestion | undefined;
  /** `works`, `waits` and `asks` have no screen. `ready` ended without one, and `stopped` did not end. The developer stopped the one that is `halted`. Another screen shows the one that is `elsewhere`. */
  readonly state:
    'asks' | 'closed' | 'elsewhere' | 'halted' | 'ready' | 'stopped' | 'waits' | 'works';
}

/** An old session with work that is nowhere else. */
export interface OldWork {
  readonly sessionId: string;
  readonly usedAt: Date;
}

export interface ModelChoice {
  readonly id: string;
  readonly name: string;
  readonly source: string;
}

export type SignInWay = 'api_key' | 'oauth';

export interface ModelSource {
  readonly id: string;
  readonly name: string;
  readonly isConnected: boolean;
  readonly ways: readonly SignInWay[];
}

export interface Endpoint {
  readonly id: string;
  readonly url: string;
  readonly api: 'anthropic' | 'openai';
}

/** All that the screen needs from the rest of Udon. The screen knows no engine. */
export interface Backend
  extends DropBackend, MemoryBackend, ServiceBackend, SetupBackend, SharingBackend {
  /** Whether the terminal can draw the icons of a Nerd Font. */
  readonly hasIcons: boolean;
  /** Udon calls the developer back when the work ends or needs them. */
  readonly notifies: boolean;
  readonly version: string;
  /** Not the developer looks at this screen, but a guest. Then most things are not for them. */
  readonly isForVisitor?: boolean;
  readonly folder: string;
  /** The sandbox of a new session. Missing when it works in the folder itself. */
  readonly sandbox: string | undefined;
  /** Where the agents start that the developer sends off from the list. It stays the same when they open another project. */
  readonly newAgents: { readonly folder: string; readonly sandbox: string | undefined };
  /** Looks which places are ready. It gets the place of the session. */
  readonly listPlaces: (current: string) => Promise<readonly KnownPlace[]>;
  /** Keeps the key of an account when the place accepts it. */
  readonly connectPlace: (id: string, key: string) => Promise<void>;
  /** Where the developer wants new sessions of this project. Null when Udon decides. */
  readonly readUsualPlace: () => Promise<string | null>;
  readonly saveUsualPlace: (place: string | null) => Promise<void>;
  /** Rejects with a `WorkLeftError` when a move would lose work. */
  readonly open: (
    options: OpenOptions,
    onEvent: (event: UdonEvent) => void,
  ) => Promise<Conversation>;
  /** Starts a new session that works in the background. Its questions wait in the list. */
  readonly startAway: (
    task: string,
    choice: { readonly mode: Mode; readonly model: string },
  ) => Promise<void>;
  readonly readBranch: () => Promise<string | undefined>;
  readonly listSessions: () => Promise<readonly EarlierSession[]>;
  /** What works in the background now, in all projects, and what the developer has not seen yet. */
  readonly listAway: () => Promise<readonly EarlierSession[]>;
  /** What was said in a session, without opening it. */
  readonly readHistory: (id: string) => Promise<readonly UdonEvent[]>;
  /** Deletes old sandboxes and copies without work. Gives the sessions that hold some. */
  readonly cleanUp: () => Promise<readonly OldWork[]>;
  /** Deletes the sandbox and the copy of a session, with the work in them. */
  readonly deleteWork: (sessionId: string) => Promise<void>;
  /** Stops the work of a session without a screen. The session stays. */
  readonly stopAway: (sessionId: string) => Promise<void>;
  /** Answers its question. Gives false when that does not wait any more. */
  readonly answerAway: (sessionId: string, questionId: string, isYes: boolean) => Promise<boolean>;
  /** Stops a session, and deletes its sandbox, its copy and its conversation. It stays when its sandbox does. */
  readonly deleteSession: (sessionId: string) => Promise<void>;
  /** The name that the developer gave it. Empty when it has none. */
  readonly readSessionName: (sessionId: string) => Promise<string>;
  /** An empty name takes the old one away. */
  readonly renameSession: (sessionId: string, name: string) => Promise<void>;
  readonly listModels: () => Promise<readonly ModelChoice[]>;
  readonly listSources: () => Promise<readonly ModelSource[]>;
  readonly signIn: (id: string, way: SignInWay, dialog: Dialog) => Promise<void>;
  readonly connect: (endpoint: Endpoint, key: string) => Promise<void>;
  /** As the last `saveSettings` left them. */
  readonly settings: unknown;
  readonly saveSettings: (settings: object) => Promise<void>;
  readonly openUrl: (url: string) => Promise<void>;
  /** Asks the server. A database, for example, has no page for a browser. */
  readonly isWebPage: (url: string) => Promise<boolean>;
  /** The terminal copies too, but not every terminal can. */
  readonly copy: (text: string) => Promise<void>;
}

export interface ScreenOptions {
  readonly backend: Backend;
  /** `<provider>/<model>` */
  readonly model: string;
  /** What the developer must know before the first message. */
  readonly problem?: string | undefined;
  /** The session to open first, or `true` for the list of them, or the list of the agents. It keeps its own model without one. */
  readonly earlier?:
    'agents' | true | { readonly id: string; readonly model: string | undefined } | undefined;
}
