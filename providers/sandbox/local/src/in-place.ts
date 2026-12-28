import { realpath } from 'node:fs/promises';
import { tmpdir } from 'node:os';

import type { SandboxManager } from '@anthropic-ai/sandbox-runtime';
import { quote } from '@udon/command-runner';
import type { CommandRequest, InPlaceFolder, InPlaceSandbox } from '@udon/provider-api';

import { localRunner } from './runner.ts';

type Manager = typeof SandboxManager;

const WRITE = 'mkdir -p "$(dirname "$UDON_FILE")" && cat > "$UDON_FILE"';

/**
 * Lets the system of this computer hold every command: Seatbelt on macOS, bubblewrap on Linux. A
 * process has one such sandbox at a time. Throws when the wall does not stand.
 */
export async function openInPlaceSandbox(
  { folder, readOnly }: InPlaceFolder,
  allowedHosts: readonly string[],
): Promise<InPlaceSandbox> {
  // It loads a proxy and its certificates, and most sessions need neither.
  const { SandboxManager: manager } = await import('@anthropic-ai/sandbox-runtime');
  await using undo = new AsyncDisposableStack();
  undo.defer(async () => manager.reset());
  await orNoWall(async () => {
    await manager.initialize({
      filesystem: {
        allowWrite: [folder, await realpath(tmpdir())].map((path) => toLiteral(path)),
        denyRead: [],
        denyWrite: readOnly.map((path) => toLiteral(path)),
      },
      network: { allowedDomains: [...allowedHosts], deniedDomains: [] },
    });
    await tryWall(manager, folder);
  });
  const cleanup = undo.move();
  return {
    findRunning: localRunner.findRunning,
    run: async (request) => run(manager, request),
    stop: localRunner.stop,
    writeFile: async (file, content) => write(manager, { content, file, folder }),
    [Symbol.asyncDispose]: async () => cleanup.disposeAsync(),
  };
}

/** The name of a folder can have signs that are a pattern for the sandbox. */
function toLiteral(path: string): { readonly literal: true; readonly path: string } {
  return { literal: true, path };
}

async function orNoWall(build: () => Promise<void>): Promise<void> {
  try {
    await build();
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Udon cannot build the wall of "in-place" here, so no agent started: ${reason}. The wall cannot stand inside another sandbox. On Linux, it needs bubblewrap, socat and ripgrep.`,
      { cause: error },
    );
  }
}

/** The system can refuse the sandbox only when a command starts, for example inside another one. */
async function tryWall(manager: Manager, folder: string): Promise<void> {
  // Without a part that is only a warning, commands reach the sockets of other programs.
  const [warning] = manager.checkDependencies().warnings;
  const problem = warning ?? (await runHeld(manager, { command: 'true', folder }));
  if (problem !== undefined) {
    throw new Error(problem);
  }
}

async function run(manager: Manager, request: CommandRequest): Promise<number> {
  try {
    return await localRunner.run({ ...request, command: await wrap(manager, request.command) });
  } finally {
    manager.cleanupAfterCommand();
  }
}

/** A process inside of the wall writes, so a link leads no further than for a command. */
async function write(
  manager: Manager,
  {
    content,
    file,
    folder,
  }: { readonly content: Uint8Array; readonly file: string; readonly folder: string },
): Promise<void> {
  const problem = await runHeld(manager, { command: WRITE, content, file, folder });
  if (problem !== undefined) {
    throw new Error(
      `Udon did not write ${file}. This session can change only the project and the temporary folder, and never .git. ${problem}`,
    );
  }
}

interface HeldCommand {
  readonly command: string;
  readonly content?: Uint8Array;
  readonly file?: string;
  readonly folder: string;
}

/** Runs a short command of Udon, and gives what it says when it fails. */
async function runHeld(
  manager: Manager,
  { command, content = new Uint8Array(), file, folder }: HeldCommand,
): Promise<string | undefined> {
  try {
    const child = Bun.spawn(['/bin/sh', '-c', await wrap(manager, command)], {
      cwd: folder,
      env: { ...Bun.env, UDON_FILE: file },
      stderr: 'pipe',
      stdin: new Blob([content]),
      stdout: 'ignore',
      windowsHide: true,
    });
    const [errors, exitCode] = await Promise.all([child.stderr.text(), child.exited]);
    return exitCode === 0 ? undefined : errors.trim() || `exit code ${exitCode}`;
  } finally {
    manager.cleanupAfterCommand();
  }
}

async function wrap(manager: Manager, command: string): Promise<string> {
  // The sandbox sets a folder of its own, which other programs of the developer share.
  const own = `export TMPDIR=${quote(tmpdir())}\n${command}`;
  return manager.wrapWithSandbox(own, Bun.which('bash') ?? '/bin/sh');
}
