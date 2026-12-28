import { Command, Option } from '@commander-js/extra-typings';
import { clean } from '@udon/events';

import manifest from '../package.json' with { type: 'json' };
import { showAgents } from './agents.ts';
import { addExtensions } from './extension-commands.ts';
import { takeResumeToken } from './home.ts';
import { connect, showModels, signIn, signOut } from './login.ts';
import { addProject } from './project-commands.ts';
import { addRuns } from './run-commands.ts';
import { addSharing } from './sharing-commands.ts';

const program = new Command('udon')
  .description('A coding agent that one config file controls.')
  .version(manifest.version)
  .addHelpText(
    'after',
    "\nUDON_MODEL sets the model. UDON_SANDBOX sets the sandbox. UDON_HOME sets the folder of Udon's own files (default: ~/.config/udon). UDON_SETUP=off opens a new project without its first questions.",
  );

addRuns(program);

program
  .command('agents')
  .description('show what works in the background, in all projects')
  .action(showAgents);

addProject(program);
addSharing(program);
addExtensions(program);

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

// Before anything else starts, because a program gets the variables of Udon.
takeResumeToken();
try {
  await program.parseAsync();
} catch (error) {
  process.stderr.write(`${clean(error instanceof Error ? error.message : String(error))}\n`);
  process.exitCode = 1;
}
