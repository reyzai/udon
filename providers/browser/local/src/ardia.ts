import { homedir, tmpdir } from 'node:os';
import path from 'node:path';

import { install, runProgram } from '@udon/local-programs';
import type { BrowserProvider, Readiness } from '@udon/provider-api';

import { createCalls } from './calls.ts';
import type { Program } from './calls.ts';

const CHECK_MS = 10_000;

/** The browser that the developer uses, with their logins. The agent gets tabs of its own there. */
export function createArdia(): BrowserProvider {
  const program: Program = {
    find: async () => {
      // Ardia puts its program there, and not every shell looks into this folder.
      const usual = path.join(homedir(), '.local', 'bin', 'ardia');
      const found = Bun.which('ardia') ?? ((await Bun.file(usual).exists()) ? usual : null);
      return found === null ? undefined : [found, 'browse'];
    },
    mark: ['--'],
    writeSteps: (steps) => steps.map((step) => JSON.stringify(step)).join('\n'),
  };
  const brew = process.platform === 'darwin' ? Bun.which('brew') : null;
  return {
    ...createCalls(program),
    about: 'Your own browser with all your logins. The agent gets tabs of its own.',
    check: async () => checkArdia(program),
    hasLogins: true,
    ...(brew !== null && {
      install: {
        command: 'brew install --cask ardia',
        run: async () => {
          if (!(await isArdiaInstalled())) {
            await install([brew, 'install', '--cask', 'ardia'], tmpdir());
          }
        },
      },
    }),
    name: 'ardia',
    title: 'Ardia',
  };
}

async function checkArdia(program: Program): Promise<Readiness> {
  const found = await program.find();
  if (found === undefined) {
    return (await isArdiaInstalled())
      ? {
          help: 'Ardia is there, but its command is not. Open Ardia, then Settings › Plugins › Command Line, and choose it here again.',
          state: 'off',
        }
      : { help: 'Get it from https://ardia.dev/downloads and open it once.', state: 'missing' };
  }
  const [ardia = 'ardia'] = found;
  const { isOk } = await runProgram([ardia, 'call', 'hello'], {
    cwd: tmpdir(),
    timeoutMs: CHECK_MS,
  });
  return isOk
    ? { state: 'ready' }
    : { help: 'Ardia does not run now. Open it, and choose it here again.', state: 'off' };
}

async function isArdiaInstalled(): Promise<boolean> {
  return (
    process.platform === 'darwin' &&
    Bun.file('/Applications/Ardia.app/Contents/Info.plist').exists()
  );
}
