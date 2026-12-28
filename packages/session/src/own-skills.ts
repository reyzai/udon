import { cp, mkdir, mkdtemp, rename, rm } from 'node:fs/promises';
import path from 'node:path';

import { loadSkillsFromDir } from '@earendil-works/pi-coding-agent';

import { openPiHome } from './runtime.ts';

const FILE = 'SKILL.md';
/** The rule of agentskills.io. The name is a folder too, so no name leads out of the others. */
const NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;

export interface OwnSkill {
  readonly description: string;
  readonly name: string;
}

/** Copies a skill into the home of Udon, in the place of one with the same name. Gives its name. */
export async function addSkill(home: string, folder: string): Promise<string> {
  const found = readSkills(folder).find(({ filePath }) => filePath === path.join(folder, FILE));
  if (found === undefined) {
    throw new Error(`${folder} has no ${FILE} with a description.`);
  }
  if (!NAME.test(found.name)) {
    throw new Error('The name of a skill has only small letters, numbers and "-".');
  }
  const piHome = await openPiHome(home);
  // A session can start at any time, so it never sees a half of the skill.
  const work = await mkdtemp(path.join(piHome, 'skill-'));
  try {
    const next = path.join(work, 'next');
    await cp(folder, next, { dereference: true, recursive: true });
    const skills = findSkills(piHome);
    const place = path.join(skills, found.name);
    await mkdir(skills, { recursive: true });
    await rm(place, { force: true, recursive: true });
    await rename(next, place);
  } finally {
    await rm(work, { force: true, recursive: true });
  }
  return found.name;
}

/** The skills that `addSkill` copied. Udon also reads `~/.agents/skills` and those of a project. */
export async function listSkills(home: string): Promise<readonly OwnSkill[]> {
  return readSkills(findSkills(await openPiHome(home))).map(({ description, name }) => ({
    description,
    name,
  }));
}

export async function removeSkill(home: string, name: string): Promise<void> {
  const skills = findSkills(await openPiHome(home));
  if (!NAME.test(name) || !(await Bun.file(path.join(skills, name, FILE)).exists())) {
    throw new Error(`Udon has no skill "${name}" of its own. See them: udon skill list`);
  }
  await rm(path.join(skills, name), { recursive: true });
}

/** Pi looks for skills there by itself. */
function findSkills(piHome: string): string {
  return path.join(piHome, 'skills');
}

function readSkills(folder: string): ReturnType<typeof loadSkillsFromDir>['skills'] {
  return loadSkillsFromDir({ dir: folder, source: 'user' }).skills;
}
