import { Command, Option } from '@commander-js/extra-typings';
import { clean, MODES } from '@udon/events';

import manifest from '../package.json' with { type: 'json' };
import { showAgents } from './agents.ts';
import { showEnvironment, showProof } from './environment.ts';
import { DEFAULT_MODEL, takeResumeToken } from './home.ts';
import { connect, showModels, signIn, signOut } from './login.ts';
import { runSession } from './run.ts';
import { init, setUp } from './setup.ts';
import { addSharing } from './sharing-commands.ts';

/** Nobody is there to say yes, so `manual` leaves only what reads. */
const modeOption = new Option(
  '--mode <name>',
  'what the agent may do without you, for a run without the screen: free runs every step, auto runs what a small model finds safe, manual runs only what reads; each question gets a no (default: free)',
).choices(MODES);

const program = new Command('udon')
  .description('A coding agent that one config file controls.')
  .version(manifest.version)
  .addHelpText(
    'after',
    "\nUDON_MODEL sets the model. UDON_SANDBOX sets the sandbox. UDON_HOME sets the folder of Udon's own files (default: ~/.config/udon). UDON_SETUP=off opens a new project without its first questions.",
  );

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
    'where the agent works: local, local:docker, local:podman, local:apple, local:folder, sail, e2b, daytona, modal or vercel for a machine of that company, in-place for this folder with a wall, or none for this folder without one; the wall lets the agent write only in the project and in a temporary folder of its own, never in .git, and opens only the hosts under allowed-hosts in the personal config (default: local when the project has a recipe, else none)',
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
  .option('--json', 'print one event per line, for programs', false)
  .action(async (words, { continue: isLast, json, mode, model, resume, sandbox }) => {
    refuseUnknown(program.args);
    process.exitCode = await runSession({
      json,
      message: words.join(' '),
      mode,
      model,
      resume: isLast === true ? 'latest' : resume,
      sandbox,
    });
  });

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
  .option('--json', 'print one event per line, for programs', false)
  .action(async (words, { json, mode, model, session }) => {
    process.exitCode = await runSession({
      goesOn: true,
      json,
      message: words.join(' '),
      mode,
      model,
      resume: session,
    });
  });

program
  .command('agents')
  .description('show what works in the background, in all projects')
  .action(showAgents);

program
  .command('init')
  .description(
    'set up Udon for this project again: the models, the place where it works, and what agents can use',
  )
  .option('--model <provider/model>', 'the model for hard work, which leads each session')
  .option('-y, --yes', 'take the usual answers and ask nothing', false)
  .action(init);

program
  .command('setup')
  .description('let the agent write .udon/environment.yaml, which says what a sandbox needs')
  .option('--model <provider/model>', `the model to use (default: ${DEFAULT_MODEL})`)
  .option('--sandbox <name>', 'where it works (default: local)')
  .action(async (options) => {
    process.exitCode = await setUp(options);
  });

program
  .command('environment')
  .description(
    'allow .udon/environment.yaml, try it in an empty sandbox, and check the project there',
  )
  .option('--sandbox <name>', 'where to try it (default: local)')
  .action(async ({ sandbox }) => {
    process.exitCode = await showEnvironment(sandbox);
  });

program
  .command('proof')
  .description(
    'run the checks of the newest commit in clean sandboxes, so that CI does not run them again',
  )
  .option('--base <branch>', 'where the work wants to go (default: the usual branch of origin)')
  .option('--publish', 'tell GitHub which checks passed; do this before you push the branch', false)
  .option('--sandbox <name>', 'where to check it (default: local)')
  .action(async (options) => {
    process.exitCode = await showProof(options);
  });

addSharing(program);

program
  .command('login')
  .description(
    'connect a model provider with a subscription or a key, or another company with a key, such as Sail or a web search',
  )
  .argument('[provider]', 'Udon shows a list when it is missing')
  .option('--name <account>', 'connect one more account, with your name for it')
  .action(async (provider: string | undefined, { name }: { readonly name?: string }) =>
    signIn(provider, name),
  );

program
  .command('logout')
  .description('forget the login of a provider, or an address that you added')
  .argument('<provider>')
  .action(signOut);

program
  .command('connect')
  .description('add any API that is compatible with OpenAI or Anthropic')
  .argument('<name>', 'your name for it')
  .argument('<url>', 'for example http://localhost:11434/v1')
  .addOption(
    new Option('--api <kind>', 'what the API is compatible with')
      .choices(['openai', 'anthropic'] as const)
      .default('openai' as const),
  )
  .option('--model <id...>', 'its models; Udon asks the server when they are missing')
  .action(async (id, url, { api, model = [] }) => {
    await connect({ api, id, models: model, url });
  });

program
  .command('models')
  .description('list the models that you can use now')
  .argument('[provider]')
  .action(showModels);

/** One plain word is a command that Udon does not have, and no work for an agent. */
function refuseUnknown([word = '', ...others]: readonly string[]): void {
  if (others.length === 0 && /^[a-z][a-z-]*$/u.test(word) && word !== 'run') {
    throw new Error(
      `Udon has no command "${word}". All commands: udon --help\nTo send it as a message: udon run ${word}`,
    );
  }
}

// Before anything else starts, because a program gets the variables of Udon.
takeResumeToken();
try {
  await program.parseAsync();
} catch (error) {
  process.stderr.write(`${clean(error instanceof Error ? error.message : String(error))}\n`);
  process.exitCode = 1;
}
