import { mkdtemp, realpath, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import type { SandboxManager } from '@anthropic-ai/sandbox-runtime';
import { quote } from '@udon/command-runner';
import type { CommandRequest, InPlaceFolder, InPlaceSandbox } from '@udon/provider-api';

import { openNetwork } from './in-place-network.ts';
import type { InPlaceNetwork } from './in-place-network.ts';
import { localRunner } from './runner.ts';

interface Wall {
  readonly folder: string;
  readonly manager: typeof SandboxManager;
  /** The commands of this session have it for themselves. */
  readonly temporary: string;
}

const WRITE = 'mkdir -p "$(dirname "$UDON_FILE")" && cat > "$UDON_FILE"';

const HTTP = 80;
const HTTPS = 443;
const CLEAN = 'rm -rf "$TMPDIR"';
/**
 * No repository starts in the project, because its settings can name a program that runs when the
 * developer looks there with git.
 */
const NEW_REPOSITORIES = '**/.[gG][iI][tT]';

/**
 * Lets Seatbelt of macOS hold every command. A process has one such sandbox at a time. Throws when
 * the wall does not stand.
 */
export async function openInPlaceSandbox(
  { deniedHosts, folder, readOnly }: InPlaceFolder,
  network: InPlaceNetwork,
): Promise<InPlaceSandbox> {
  if (process.platform !== 'darwin') {
    throw new Error(
      'The sandbox "in-place" works only on macOS for now, so no agent started. Use another one, for example --sandbox local.',
    );
  }
  // It loads a proxy and its certificates, and most sessions need neither.
  const {
    getDefaultWritePaths,
    rulesOnHost,
    SandboxManager: manager,
  } = await import('@anthropic-ai/sandbox-runtime');
  await using undo = new AsyncDisposableStack();
  undo.defer(async () => manager.reset());
  // Other programs use these too, and the package opens them for writing in each sandbox.
  const shared = getDefaultWritePaths().filter((name) => !name.startsWith('/dev/'));
  // Programs outside of the wall trust what is in the folder that all of them share.
  const temporary = await realpath(await mkdtemp(path.join(tmpdir(), 'udon-wall-')));
  const wall = { folder, manager, temporary };
  const { ask, rules } = openNetwork(network, deniedHosts);
  await orNoWall(temporary, async () => {
    await manager.initialize(
      {
        filesystem: {
          allowWrite: [folder, temporary].map((name) => toLiteral(name)),
          denyRead: [],
          denyWrite: [
            ...[...readOnly, ...shared].map((name) => toLiteral(name)),
            path.join(folder, NEW_REPOSITORIES),
          ],
        },
        network: rules,
      },
      ask,
    );
    await tryWall(wall);
  });
  // A process of the agent can still run and make a link, so the deletion has the same limits.
  undo.defer(async () => {
    await runHeld(wall, { command: CLEAN });
  });
  const cleanup = undo.move();
  return {
    findRunning: localRunner.findRunning,
    hasInternet: network.hasInternet,
    isDenied: ({ hostname, port, protocol }) => {
      const usual = protocol === 'https:' ? HTTPS : HTTP;
      const { deny } = rulesOnHost(
        { denyRead: rules.deniedDomains },
        hostname,
        Number(port || usual),
      );
      return deny.length > 0;
    },
    run: async (request) => run(wall, request),
    stop: localRunner.stop,
    writeFile: async (file, content) => write(wall, file, content),
    [Symbol.asyncDispose]: async () => cleanup.disposeAsync(),
  };
}

/** The name of a folder can have signs that are a pattern for the sandbox. */
function toLiteral(name: string): { readonly literal: true; readonly path: string } {
  return { literal: true, path: name };
}

async function orNoWall(temporary: string, build: () => Promise<void>): Promise<void> {
  try {
    await build();
  } catch (error) {
    // No command of the agent has run, so the folder is empty.
    await rmdir(temporary);
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Udon cannot build the wall of "in-place" here, so no agent started: ${reason}. The wall cannot stand inside another sandbox.`,
      { cause: error },
    );
  }
}

/** The system can refuse the sandbox only when a command starts, for example inside another one. */
async function tryWall(wall: Wall): Promise<void> {
  const problem = await runHeld(wall, { command: 'true' });
  if (problem !== undefined) {
    throw new Error(problem);
  }
}

async function run(wall: Wall, request: CommandRequest): Promise<number> {
  try {
    return await localRunner.run({ ...request, command: await wrap(wall, request.command) });
  } finally {
    wall.manager.cleanupAfterCommand();
  }
}

/** A process inside of the wall writes, so a link leads no further than for a command. */
async function write(wall: Wall, file: string, content: Uint8Array): Promise<void> {
  const problem = await runHeld(wall, { command: WRITE, content, file });
  if (problem !== undefined) {
    throw new Error(
      `Udon did not write ${file}. This session can change only the project and $TMPDIR, and never .git. ${problem}`,
    );
  }
}

interface HeldCommand {
  readonly command: string;
  readonly content?: Uint8Array;
  readonly file?: string;
}

/** Runs a short command of Udon, and gives what it says when it fails. */
async function runHeld(
  wall: Wall,
  { command, content = new Uint8Array(), file }: HeldCommand,
): Promise<string | undefined> {
  try {
    const child = Bun.spawn(['/bin/sh', '-c', await wrap(wall, command)], {
      cwd: wall.folder,
      env: { ...Bun.env, UDON_FILE: file },
      stderr: 'pipe',
      stdin: new Blob([content]),
      stdout: 'ignore',
      windowsHide: true,
    });
    const [errors, exitCode] = await Promise.all([child.stderr.text(), child.exited]);
    return exitCode === 0 ? undefined : errors.trim() || `exit code ${exitCode}`;
  } finally {
    wall.manager.cleanupAfterCommand();
  }
}

async function wrap({ manager, temporary }: Wall, command: string): Promise<string> {
  // The package names a folder that other programs share.
  const own = `export TMPDIR=${quote(temporary)}\n${command}`;
  return manager.wrapWithSandbox(own, Bun.which('bash') ?? '/bin/sh');
}
