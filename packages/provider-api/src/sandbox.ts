export interface CommandRequest {
  readonly command: string;
  /** An absolute path. */
  readonly cwd: string;
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly signal?: AbortSignal | undefined;
  readonly timeoutSeconds?: number | undefined;
  readonly onOutput: (chunk: Buffer) => void;
  /**
   * Runs before the command starts. The handle can find the command again after a restart,
   * so the caller saves it here. When this fails, the command never starts.
   */
  readonly onReady: (handle: string) => Promise<void> | void;
}

/** A place that runs commands. */
export interface CommandRunner {
  /**
   * Runs a command and gives its exit code.
   * Rejects with the message `aborted` or `timeout:<seconds>`, which Pi shows to the agent.
   */
  readonly run: (request: CommandRequest) => Promise<number>;
  /**
   * Gives the handles of which something still runs, for example a server that an ended command
   * left in the background.
   */
  readonly findRunning: (handles: readonly string[]) => Promise<readonly string[]>;
  /** Stops a command from an earlier process. Gives false when nothing of it runs any more. */
  readonly stop: (handle: string) => Promise<boolean>;
}

/** The folder of a sandbox in place. */
export interface InPlaceFolder {
  /** Commands can write only in here, and in the folder for temporary files. */
  readonly folder: string;
  /** Files and folders that nobody can change, also when they are in `folder`. */
  readonly readOnly: readonly string[];
  /** Commands never reach these hosts, whatever is open. */
  readonly deniedHosts: readonly string[];
}

/**
 * A wall around a folder of this computer, without a copy: the files are those of the developer.
 * Its commands reach no host that the developer did not allow.
 */
export interface InPlaceSandbox extends AsyncDisposable, CommandRunner {
  /** Commands reach every public host that nobody denied. */
  readonly hasInternet: boolean;
  /** Says if a host is closed, whatever else is open. It knows each form of a name and an address. */
  readonly isDenied: (address: URL) => boolean;
  /** Writes a file with the limits of a command, and creates the folders above it. */
  readonly writeFile: (file: string, content: Uint8Array) => Promise<void>;
}

/** Names what is installed for a project. Another key means that other things are installed. */
export interface StateName {
  /** The folder of the project on this computer. */
  readonly project: string;
  readonly key: string;
}

export interface SavedState {
  readonly project: string;
  readonly savedAt: Date;
}

/** A port of a sandbox that is open on this computer too. Only this computer can connect. */
export interface Forward extends AsyncDisposable {
  /** The port on this computer. It is the same one, or another one when that is taken. */
  readonly port: number;
}

/**
 * A machine or folder for one job, apart from the files of the developer.
 * Its commands get the variables of the request and what a shell needs, never those of the developer.
 */
export interface Sandbox extends CommandRunner {
  /** `reopen` finds the sandbox by it after a restart. */
  readonly id: string;
  /** The absolute path of the folder for the project. It exists and is empty at the start. */
  readonly folder: string;
  /** Other programs run on the same machine, so not every open port belongs to the sandbox. */
  readonly isOnSharedMachine: boolean;
  /**
   * Writes a file and creates the folders above it.
   * A path is absolute or starts from `folder`. Many files travel faster as one archive.
   */
  readonly writeFile: (path: string, content: Uint8Array) => Promise<void>;
  /** Gives undefined when there is no such file. */
  readonly readFile: (path: string) => Promise<Uint8Array | undefined>;
  /**
   * Nobody uses the sandbox for now. Its files stay, and `reopen` wakes it. Commands can end.
   * A machine that costs memory or money stops here.
   */
  readonly suspend: () => Promise<void>;
  /**
   * Saves all files, so that a new sandbox can start with them. A project has one saved state, and
   * this one replaces it. Missing when the provider cannot do it.
   */
  readonly save?: (name: StateName, signal?: AbortSignal) => Promise<void>;
  /** Missing when the sandbox has the ports of this computer, or when the provider cannot do it. */
  readonly forward?: (port: number) => Promise<Forward>;
  /** Stops all commands and deletes all files. Does nothing the second time. */
  readonly destroy: () => Promise<void>;
}

export interface NewSandbox {
  /** Starts with the files of this saved state. The sandbox is empty when there is none. */
  readonly from?: StateName | undefined;
  /**
   * Only this process uses it, so nobody finds it again. A provider with machines deletes it when
   * the process ends, also after a crash.
   */
  readonly isTemporary?: boolean;
}

/** Can a sandbox start now? */
export interface Readiness {
  readonly state: 'missing' | 'off' | 'ready' | 'unconnected';
  /** What the developer does when it is missing or off. */
  readonly help?: string;
}

export interface SandboxProvider {
  /** The name in the config. */
  readonly name: string;
  /** The name for people. Without it, the developer cannot choose this provider from a list. */
  readonly title?: string;
  /** Missing when it is always ready. */
  readonly check?: () => Promise<Readiness>;
  /** Missing when it needs no account. */
  readonly account?: {
    /** Keeps the key on this computer when the provider accepts it. */
    readonly connect: (key: string) => Promise<void>;
    readonly disconnect: () => Promise<void>;
  };
  /** Its sandboxes run on another computer, so the files of the project leave this one. */
  readonly isRemote?: boolean;
  /** A name can stand for several providers. This picks the one that a new session gets. */
  readonly choose?: () => Promise<SandboxProvider>;
  readonly create: (wanted?: NewSandbox) => Promise<Sandbox>;
  /** Deletes the saved states that nobody wants any more. They are only a faster start. */
  readonly clearSaved?: (isOld: (state: SavedState) => Promise<boolean> | boolean) => Promise<void>;
  /** Finds a sandbox from an earlier process. Gives undefined when it does not exist any more. */
  readonly reopen: (id: string) => Promise<Sandbox | undefined>;
}
