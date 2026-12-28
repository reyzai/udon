import { Option } from '@commander-js/extra-typings';
import type { Command } from '@commander-js/extra-typings';
import { readHost } from '@udon/config';
import { MODES } from '@udon/events';

import { DEFAULT_MODEL } from './home.ts';
import { runSession } from './run.ts';

/** Nobody is there to say yes, so `manual` leaves only what reads. */
const modeOption = new Option(
  '--mode <name>',
  'what the agent may do without you, for a run without the screen: free runs every step, auto runs what a small model finds safe, manual runs only what reads; each question gets a no (default: free)',
).choices(MODES);
const servicesOption = new Option(
  '--no-services',
  'start no MCP service for this run, not yours and not those of the project',
);
const internetOption = new Option(
  '--allow-internet',
  'in-place only: open the internet for this run: commands reach every public host by its name, and the agent gets the web search of your config; this computer and its network stay closed; an in-place session never has a browser',
);
const denyOption = new Option(
  '--deny-host <host>',
  'in-place only: keep this host and its subdomains closed for this run, also when allowed-hosts or --allow-internet opens it; give it again for one more; the hosts of the Git remotes are always closed',
).argParser((host, before: readonly string[] | undefined) => [...(before ?? []), readHost(host)]);

/** The commands that give an agent work. */
export function addRuns(program: Command): void {
  program
    .command('run', { isDefault: true })
    .description('start a session in this folder')
    .argument(
      '[message...]',
      'what to do, or - to read it from the standard input; Udon asks for it when it is missing',
    )
    .option('--model <provider/model>', `the model to use (default: ${DEFAULT_MODEL})`)
    .option(
      '--sandbox <name>',
      'where the agent works: local, local:docker, local:podman, local:apple, local:folder, sail, e2b, daytona, modal or vercel for a machine of that company, in-place for this folder with a wall (macOS only for now), or none for this folder without one; the wall lets the agent write only in the project and in a temporary folder of its own, never in .git, makes no repository, also none for a test, and opens only the hosts under allowed-hosts in the personal config (default: local when the project has a recipe, else none)',
    )
    .addOption(
      new Option('-c, --continue', 'go on with the last session of this folder').conflicts([
        'resume',
        'sandbox',
      ]),
    )
    .addOption(
      new Option(
        '-r, --resume [id]',
        'go on with this session; Udon shows a list when the id is missing',
      ).conflicts('sandbox'),
    )
    .addOption(modeOption)
    .addOption(servicesOption)
    .addOption(internetOption)
    .addOption(denyOption)
    .option('--json', 'print one event per line, for programs', false)
    .action(async (words, { continue: isLast, resume, ...options }) => {
      refuseUnknown(program.args);
      process.exitCode = await runSession({
        ...options,
        message: words.join(' '),
        resume: isLast === true ? 'latest' : resume,
      });
    });
  addResume(program);
}

function addResume(program: Command): void {
  program
    .command('resume')
    .description('go on with the last session of this folder without the screen, for scripts')
    .argument(
      '[message...]',
      'what to do next, or - to read it from the standard input; the agent just goes on when it is missing',
    )
    .option('--session <id>', 'another session than the last one', 'latest')
    .option('--model <provider/model>', 'use another model from now on')
    .addOption(modeOption)
    .addOption(servicesOption)
    .addOption(internetOption)
    .addOption(denyOption)
    .option('--json', 'print one event per line, for programs', false)
    .action(async (words, { session, ...options }) => {
      process.exitCode = await runSession({
        ...options,
        goesOn: true,
        message: words.join(' '),
        resume: session,
      });
    });
}

/** One plain word is a command that Udon does not have, and no work for an agent. */
function refuseUnknown([word = '', ...others]: readonly string[]): void {
  if (others.length === 0 && /^[a-z][a-z-]*$/u.test(word) && word !== 'run') {
    throw new Error(
      `Udon has no command "${word}". All commands: udon --help\nTo send it as a message: udon run ${word}`,
    );
  }
}
