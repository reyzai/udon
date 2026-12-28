import { rm } from 'node:fs/promises';

import type { Prepared } from '@udon/environment';
import type { FileQuestion, UdonEvent } from '@udon/events';
import type { CommandRunner, InPlaceSandbox, Sandbox, SandboxProvider } from '@udon/provider-api';
import { openSharedFiles } from '@udon/workspace';
import type {
  ChangedFile,
  Delivery,
  JobPlace,
  JobRecord,
  Question,
  SharedFiles,
  SharedFilesOptions,
  Waiting,
} from '@udon/workspace';

import { createPlaceReader } from './describe-place.ts';
import type { Place } from './describe-place.ts';
import { findState } from './job-places.ts';
import { openRecipe } from './open-recipe.ts';
import type { RecipeEnvironment } from './open-recipe.ts';
import { createCopy, findSandbox } from './open-sandbox.ts';
import type { RecipeGate } from './recipe-gate.ts';

/** Which text a file gets that waits for the developer. */
export type FileChoice = 'agent' | 'developer';

/** The files that the tools of the agent use. */
export interface AgentFiles {
  /** For files of this computer. Gives null for a file that is no image. */
  readonly findImageType?: (file: string) => Promise<string | null>;
  /** Gives undefined when there is no such file. */
  readonly read: (file: string) => Promise<Uint8Array | undefined>;
  readonly write: (file: string, content: Uint8Array) => Promise<void>;
}

/** Where a session works: in the folder of the developer, or in a sandbox. */
export interface Workplace extends AsyncDisposable {
  /** The folder as the agent knows it. */
  readonly folder: string;
  /** The same files on this computer. */
  readonly ownFolder: string;
  readonly runner: CommandRunner;
  /** The session works in a copy, and not in the folder of the developer. */
  readonly isCopy: boolean;
  /** The variables that a command gets. */
  readonly env: Readonly<Record<string, string | undefined>>;
  /** Puts the name of a secret in place of its value. Missing where Udon gives no secrets. */
  readonly hide?: RecipeGate['hider']['hide'];
  /** Missing where nothing keeps the commands of a recipe away from the computer of the developer. */
  readonly prepare?: (signal?: AbortSignal) => Promise<Prepared>;
  /** Tries a recipe in an empty sandbox of the same kind. Missing where a recipe cannot run. */
  readonly tryRecipe?: RecipeEnvironment['calls']['tryRecipe'] | undefined;
  /** Missing where there is no sandbox with a wall. */
  readonly cleanCheck?: RecipeEnvironment['calls']['cleanCheck'] | undefined;
  /** Missing when the agent works in the folder of the developer. */
  readonly files?: AgentFiles;
  /** What the commands cannot do here, for the agent. Missing where nothing is closed to them. */
  readonly limits?: string;
  /** What the wall says about the web. Missing where no wall stands. */
  readonly wall?: Pick<InPlaceSandbox, 'hasInternet' | 'isDenied'>;
  /** Writes a file through the wall. Missing where no wall stands around the files of the developer. */
  readonly writeFile?: AgentFiles['write'];
  /** Missing too, because then no file ever waits. */
  readonly settle?: (names: readonly string[], choice: FileChoice) => Promise<void>;
  /** What is different since the session started. Missing where nothing keeps a record of the files. */
  readonly listChanges?: () => Promise<readonly ChangedFile[]>;
  /** Missing when the session works in the project itself, because then it has all files. */
  readonly prepareDelivery?: () => Promise<Delivery>;
  /** The sandbox provider, or `in-place`. Null when nothing holds the agent. */
  readonly sandbox: string | null;
  readonly describe: () => Place | Promise<Place>;
  /** Opens a server of the sandbox on this computer. Missing when it is there already. */
  readonly openPort?: (port: number) => Promise<number | undefined>;
  /** Closes it on this computer. The server goes on. */
  readonly closePort?: (port: number) => Promise<void>;
  /** What the agent has to know about a new place. */
  readonly notice?: string;
  /** Only there where the session works in the project itself. See `leaveProject` of the session. */
  readonly leaveProject?: () => Promise<string>;
  /** From now on, the files stay after the session closes. */
  readonly keep: () => void;
  /** The same session opens again at once, so its machine goes on. */
  readonly stayAwake: () => void;
}

export interface SandboxPlaceOptions {
  readonly home: string;
  /** The project of the developer. */
  readonly project: string;
  /** Where the session works. Missing when it needs a copy of the project. */
  readonly folder: string | undefined;
  readonly sessionId: string;
  readonly record: JobRecord;
  /** Where the session was. Without the id of a sandbox, it gets a new one. */
  readonly saved: JobPlace | null;
  readonly provider: SandboxProvider;
  /** Says if the recipe of the project may run, and which secrets it gets. */
  readonly gate: RecipeGate;
  /** The developer said yes to the recipe before, so the sandbox can start with its result. */
  readonly isTrusted: boolean;
  readonly onEvent: (event: UdonEvent) => void;
  /** Says what the developer waits for. */
  readonly onStep: ((step: 'copies' | 'starts') => void) | undefined;
}

/** Opens the sandbox of a session, and keeps it equal to a folder on this computer. */
export async function openSandboxPlace(options: SandboxPlaceOptions): Promise<Workplace> {
  const { home, project, record, saved, sessionId } = options;
  const state = findState(home, sessionId);
  await using undo = new AsyncDisposableStack();
  const folder = options.folder ?? (await createCopy(options, undo));
  const sandbox = await findSandbox({ ...options, folder }, saved, undo);
  if (saved === null) {
    undo.defer(async () => rm(state, { force: true, recursive: true }));
  }
  const files = await openFiles(options, { folder, sandbox, state });
  const environment = openRecipe(options, sandbox, { files, folder });
  const reader = createPlaceReader(folder, sandbox, options);
  // The last one in is the first one out: the sync ends before its folders go.
  const cleanup = undo.move();
  let isKept = saved !== null;
  let staysAwake = false;
  const keep = (): void => {
    isKept = true;
    record.saveJob(sessionId, { folder, provider: options.provider.name, sandbox: sandbox.id });
  };
  if (isKept) {
    keep();
  }
  return {
    ...reader.view,
    // The variables of the developer can hold secrets. The sandbox has what a shell needs.
    env: {},
    files: createAgentFiles(sandbox, files),
    folder: sandbox.folder,
    hide: options.gate.hider.hide,
    isCopy: folder !== project,
    keep,
    listChanges: files.listChanges,
    ownFolder: folder,
    ...environment?.calls,
    ...(folder !== project && {
      prepareDelivery: async () => files.prepareDelivery(project),
    }),
    runner: options.gate.hider.wrap(files.runner),
    sandbox: options.provider.name,
    settle: async (names, choice) => settle(files, names, choice),
    stayAwake: () => {
      staysAwake = true;
    },
    [Symbol.asyncDispose]: async () => {
      await Promise.all([reader[Symbol.asyncDispose](), environment?.[Symbol.asyncDispose]()]);
      const isResting = isKept && !staysAwake;
      if (isResting) {
        // A database writes its files. When this fails, the machine stops anyway.
        await Promise.allSettled([environment?.stop()]);
      }
      await files[Symbol.asyncDispose]();
      if (isResting) {
        await sandbox.suspend();
      }
      if (!isKept) {
        await cleanup.disposeAsync();
      }
    },
  };
}

async function openFiles(
  { onEvent, onStep }: SandboxPlaceOptions,
  place: Pick<SharedFilesOptions, 'folder' | 'sandbox' | 'state'>,
): Promise<SharedFiles> {
  onStep?.('copies');
  return openSharedFiles({
    ...place,
    onError: (error) => {
      onEvent({ reason: describe(error), type: 'sync_failed' });
    },
    onWaiting: (waiting) => {
      onEvent(toWaitingEvent(waiting));
    },
  });
}

function createAgentFiles(sandbox: Sandbox, files: SharedFiles): AgentFiles {
  return {
    read: async (file) => files.work(async () => sandbox.readFile(file)),
    write: async (file, content) => {
      await files.work(async () => sandbox.writeFile(file, content));
    },
  };
}

async function settle(
  files: SharedFiles,
  names: readonly string[],
  choice: FileChoice,
): Promise<void> {
  const [file] = names;
  const question = files.waiting().questions.find((one) => one.path === file);
  if (question === undefined) {
    throw new Error(`Nothing waits in ${file}.`);
  }
  if (question.kind === 'many-deleted') {
    await files.answerDeleted(names, choice === 'agent');
    return;
  }
  const { mine, theirs } = await files.read(question);
  // A question belongs to one side, and `mine` is the text of that side.
  const isMine = (question.side === 'folder') === (choice === 'developer');
  await files.answer(question, isMine ? mine : theirs);
}

function toWaitingEvent({ questions, ...commits }: Waiting): UdonEvent {
  return { ...commits, questions: questions.map((one) => toEvent(one)), type: 'files_waiting' };
}

function toEvent({ kind, path: file }: Question): FileQuestion {
  return { kind, path: file };
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
