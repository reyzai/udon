import { joinMemories } from '@udon/memory';
import { findProject, findSharedProject } from '@udon/workspace';

/**
 * Gives the project whose memories count in a folder. All work trees of a repository have the same
 * ones, and what a folder kept before that joins them here.
 */
export async function findMemoryProject(home: string, folder: string): Promise<string> {
  const [project, shared] = await Promise.all([findProject(folder), findSharedProject(folder)]);
  await joinMemories(home, shared, [folder, project]);
  return shared;
}
