import path from 'node:path';

import type { Command } from '@commander-js/extra-typings';
import type { Service } from '@udon/config';
import { clean } from '@udon/events';
import { addSkill, listSkills, removeSkill } from '@udon/session';

import { findHome } from './home.ts';
import { changeServices, readServices } from './own-services.ts';

/** The commands that give the agent more in all projects, without a screen. */
export function addExtensions(program: Command): void {
  addMcp(program);
  addSkills(program);
}

/**
 * The services of the developer without a screen, for people and for programs that install one.
 * Udon asks no question here, because the developer or a program of theirs runs the command. What
 * the agent does in a service still waits for a yes, as `/mode` says.
 */
function addMcp(program: Command): void {
  const mcp = program
    .command('mcp')
    .description('the services that the agent can use in all your projects, as /mcp shows them');

  mcp
    .command('add')
    .description(
      'add a program on this computer, or change it, for example udon mcp add tasks -- npx some-server',
    )
    .argument('<name>', 'your name for it')
    .argument('<command>', 'the program, behind "--"')
    .argument('[args...]')
    .action(addService);

  mcp
    .command('remove')
    .description('take a service out of your file')
    .argument('<name>')
    .action(removeService);

  mcp
    .command('list')
    .description('show your services')
    .option('--json', 'print one list, for programs', false)
    .action(showServices);
}

/** The skills in the home of Udon, for people and for programs that install one. */
function addSkills(program: Command): void {
  const skill = program
    .command('skill')
    .description('the skills that only Udon has, in all your projects');

  skill
    .command('add')
    .description('copy a skill into Udon, or change it')
    .argument('<folder>', 'the folder with its SKILL.md')
    .action(copySkill);

  skill
    .command('remove')
    .description('delete the copy of a skill')
    .argument('<name>')
    .action(deleteSkill);

  skill
    .command('list')
    .description('show the skills that you added')
    .option('--json', 'print one list, for programs', false)
    .action(showSkills);
}

async function addService(name: string, command: string, args: readonly string[]): Promise<void> {
  if (/^https?:\/\//u.test(command)) {
    throw new Error('A service with an address can need a sign-in. Connect it with /mcp.');
  }
  await changeServices(findHome(), { [name]: { command, ...(args.length > 0 && { args }) } });
  process.stdout.write(`Added ${name}. The agent can use it from your next message on.\n`);
}

async function removeService(name: string): Promise<void> {
  const services = await readServices(findHome());
  if (!services.some((service) => service.name === name)) {
    throw new Error(`Udon has no service "${name}" of yours. See them: udon mcp list`);
  }
  await changeServices(findHome(), { [name]: undefined });
  process.stdout.write(`Removed ${name}.\n`);
}

async function showServices({ json }: { readonly json: boolean }): Promise<void> {
  const services = await readServices(findHome());
  if (json) {
    process.stdout.write(`${JSON.stringify(services.map((service) => describe(service)))}\n`);
    return;
  }
  for (const { name, place } of services) {
    const start = 'url' in place ? place.url : [place.command, ...(place.args ?? [])].join(' ');
    process.stdout.write(`${name}  ${clean(start)}\n`);
  }
}

/** A header or a variable can hold a key, so only the place itself gets out. */
function describe({ name, place }: Service): object {
  return 'url' in place
    ? { name, url: place.url }
    : { args: place.args ?? [], command: place.command, name };
}

async function copySkill(folder: string): Promise<void> {
  const name = await addSkill(findHome(), path.resolve(folder));
  process.stdout.write(`Added ${name}. The agent knows it in each new session.\n`);
}

async function deleteSkill(name: string): Promise<void> {
  await removeSkill(findHome(), name);
  process.stdout.write(`Removed ${name}.\n`);
}

async function showSkills({ json }: { readonly json: boolean }): Promise<void> {
  const skills = await listSkills(findHome());
  if (json) {
    process.stdout.write(`${JSON.stringify(skills)}\n`);
    return;
  }
  for (const { description, name } of skills) {
    process.stdout.write(`${name}  ${clean(description)}\n`);
  }
}
