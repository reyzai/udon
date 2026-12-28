import { realpath } from 'node:fs/promises';

import { readConfig } from '@udon/config';
import { encodeEvent } from '@udon/events';
import type { Mode, Outcome } from '@udon/events';
import { localRunner } from '@udon/sandbox-local';
import { findSession, openSession } from '@udon/session';
import type { UdonSession } from '@udon/session';

import { readOptions } from './config-options.ts';
import type { RunLimits } from './config-options.ts';
import { chooseModel, chooseSandbox, findHome, listSandboxes, PLUGINS } from './home.ts';
import { showScreen } from './interactive.ts';
import { createRemoteDialog } from './remote-dialog.ts';
import { createPlainScreen } from './screen.ts';

/** 130 is what a shell gives for a program that the developer stopped. */
const EXIT_CODES = { aborted: 130, done: 0, failed: 1 } as const satisfies Record<Outcome, number>;

/** Stands for the standard input, as for many programs. */
const STANDARD_INPUT = '-';

export interface RunOptions extends RunLimits {
  /** The agent just goes on when there is no message. Otherwise the screen opens. */
  readonly goesOn?: boolean;
  readonly json: boolean;
  /** Empty when the developer gave none, and `-` for the text of the standard input. */
  readonly message: string;
  /** What the agent may do. Without it, every step runs. */
  readonly mode?: Mode | undefined;
  readonly model?: string | undefined;
  /** The id of an earlier session, or `latest`. The developer chooses from a list with `true`. */
  readonly resume?: string | true | undefined;
  /** The sandbox provider for a new session. */
  readonly sandbox?: string | undefined;
  /** With false, no MCP service starts. */
  readonly services?: boolean | undefined;
}

/** Runs one session in the current folder and gives the exit code. */
export async function runSession(options: RunOptions): Promise<number> {
  const { goesOn = false, json, mode, resume } = options;
  const message = await readMessage(options.message);
  const interactive = message === '' && !goesOn;
  if (interactive && hasOwnRules(options)) {
    throw new Error(
      '--mode, --no-services, --allow-internet and --deny-host need a message, because they are for a run without the screen. On the screen, choose the mode with /mode.',
    );
  }
  if (interactive && (json || !process.stdin.isTTY)) {
    throw new Error('Give a message: udon run "what to do"');
  }
  if (interactive) {
    await showScreen({ ...options, model: options.model });
    return 0;
  }
  if (resume === true) {
    throw new Error('Name the session: udon --resume <id> "what to do"');
  }
  await using resources = new AsyncDisposableStack();
  const home = findHome();
  const here = await realpath(process.cwd());
  // A session works in its own folder, wherever the developer is now.
  const { repo } = resume === undefined ? { repo: here } : await findSession(home, here, resume);
  const config = await readConfig(home);
  const session = resources.use(
    await openSession({
      ...readOptions(home, config, options),
      home,
      model:
        resume === undefined
          ? await chooseModel(home, options.model)
          : (options.model ?? Bun.env['UDON_MODEL']),
      onEvent: json
        ? (event) => {
            print(encodeEvent(event));
          }
        : createPlainScreen(print),
      onRemote: json ? undefined : createRemoteDialog(),
      permission: mode && { ask: answerNo, readMode: () => mode },
      providers: PLUGINS,
      repo,
      resume,
      runner: localRunner,
      sandbox: await chooseSandbox(options.sandbox, repo),
      sandboxes: listSandboxes(home),
      services: options.services === false ? 'none' : undefined,
    }),
  );
  resources.use(abortOnSignals(session));
  return EXIT_CODES[await (message === '' ? session.resume() : session.send(message))];
}

/** The screen has a way of its own for these, or none. */
function hasOwnRules({ allowInternet, denyHost, mode, services }: RunOptions): boolean {
  return (
    mode !== undefined || services === false || allowInternet === true || denyHost !== undefined
  );
}

/**
 * Every program on the computer can read an argument, so one that starts Udon can send a private
 * message through the standard input.
 */
async function readMessage(message: string): Promise<string> {
  if (message !== STANDARD_INPUT) {
    return message;
  }
  const input = await Bun.stdin.text();
  if (input.trim() === '') {
    throw new Error('The standard input has no message.');
  }
  return input.trimEnd();
}

/** Nobody is there, so no step may wait. */
async function answerNo(): Promise<boolean> {
  await Promise.resolve();
  return false;
}

function print(line: string): void {
  process.stdout.write(line);
}

function abortOnSignals(session: UdonSession): Disposable {
  const stop = (): void => {
    void session.abort();
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  return {
    [Symbol.dispose]: () => {
      process.off('SIGINT', stop);
      process.off('SIGTERM', stop);
    },
  };
}
