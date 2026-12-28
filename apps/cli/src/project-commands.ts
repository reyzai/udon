import type { Command } from '@commander-js/extra-typings';

import { showEnvironment, showProof } from './environment.ts';
import { DEFAULT_MODEL } from './home.ts';
import { init, setUp } from './setup.ts';

/** The commands that set up a project, and check it in a sandbox. */
export function addProject(program: Command): void {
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
    .option(
      '--publish',
      'tell GitHub which checks passed; do this before you push the branch',
      false,
    )
    .option('--sandbox <name>', 'where to check it (default: local)')
    .action(async (options) => {
      process.exitCode = await showProof(options);
    });
}
