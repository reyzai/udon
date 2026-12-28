import { realpath } from 'node:fs/promises';
import path from 'node:path';

import { IN_PLACE } from '@udon/events';
import { NO_SANDBOX, SETUP_MESSAGE } from '@udon/session';

import { findHome, nameSandbox } from './home.ts';
import { showScreen } from './interactive.ts';
import { runSession } from './run.ts';
import { createWizardBackend } from './wizard-backend.ts';

export interface SetUpOptions {
  readonly model?: string | undefined;
  readonly sandbox?: string | undefined;
}

/** Lets the agent write the recipe of this project. Gives the exit code. */
export async function setUp({ model, sandbox }: SetUpOptions): Promise<number> {
  const name = nameSandbox(sandbox) ?? 'local';
  if (['local:folder', NO_SANDBOX, IN_PLACE].includes(name)) {
    throw new Error('A recipe installs programs, so it cannot run there. Use a container.');
  }
  const exitCode = await runSession({ json: false, message: SETUP_MESSAGE, model, sandbox: name });
  if (
    exitCode === 0 &&
    (await Bun.file(path.join(process.cwd(), '.udon/environment.yaml')).exists())
  ) {
    process.stdout.write(
      '\nRead .udon/environment.yaml. Udon asks before it runs for the first time. To allow it now: udon environment\n',
    );
  }
  return exitCode;
}

export interface InitOptions {
  readonly model?: string | undefined;
  /** Takes the usual answer to each question. */
  readonly yes: boolean;
}

/** Opens the first start again, or writes its usual answers without a question. */
export async function init({ model, yes }: InitOptions): Promise<void> {
  if (!yes) {
    if (!process.stdin.isTTY) {
      throw new Error('The questions need a terminal. Without one: udon init --yes');
    }
    await showScreen({ model, wizard: 'always' });
    return;
  }
  const repo = await realpath(process.cwd());
  const wizard = await createWizardBackend(findHome(), repo, { isAgain: true, model });
  const [levels, questions] = await Promise.all([
    wizard.suggestLevels(),
    wizard.listToppings(wizard.place),
  ]);
  const toppings = Object.fromEntries(questions.map(({ chosen, id }) => [id, chosen]));
  const choices = { fleet: wizard.fleet.chosen, levels, place: wizard.place, toppings };
  const files = await wizard.preview(choices);
  await wizard.save(choices);
  const lines = [
    ...files.map(({ name }) => `Wrote ${name}`),
    ...(files.length === 0 ? ['All of it was in place already.'] : []),
    ...(levels === undefined ? ['No model is connected yet: udon login'] : []),
  ];
  process.stdout.write(`${lines.join('\n')}\n`);
}
