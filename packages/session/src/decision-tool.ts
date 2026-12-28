import path from 'node:path';

import { defineTool } from '@earendil-works/pi-coding-agent';
import { Type } from 'typebox';

import { noteDecisions, readOrNothing } from './decision-notes.ts';
import type { ReadProjectFile, Tool } from './decision-notes.ts';
import type { Decisions, NewDecision } from './decisions.ts';
import { readOwn } from './files.ts';
import { mendQuote } from './mend-arguments.ts';
import { toPlainLine } from './work.ts';
import type { Workplace } from './workplace.ts';

const { Array: array, Object: object, Optional: optional, String: string } = Type;

const MIN_QUOTE_CHARS = 8;
const DESCRIPTION = `Tells the developer about a choice that you make without them. Call it before the change that carries the choice out. It does not stop you, and nobody answers.
A decision is a choice where another way was possible and the developer would see a different result: behaviour, data, limits, errors, something left out, a test that you skip, remove or change.
Not a decision: names, format, the place of code, and steps that follow from the request.
Make one call for each decision, also for one that comes up later in the work. Give its id in "decisions" of each edit or write that carries it out, and keep changes for different decisions in different calls when you can. When a command shows that the decision is right, give its id in "tries" of that command.`;

/** Gives the agent the tool for its decisions, and lets the others name them. */
export function addDecisions(
  tools: readonly Tool[],
  decisions: Decisions,
  { files, folder, hide }: Pick<Workplace, 'files' | 'folder' | 'hide'>,
): readonly Tool[] {
  const readFile = async (name: string): Promise<string | undefined> => {
    const file = path.resolve(folder, name);
    const content = files === undefined ? await readOwn(file) : await files.read(file);
    const text = content === undefined ? undefined : new TextDecoder().decode(content);
    return text === undefined || hide === undefined ? text : hide(text);
  };
  return [
    ...tools.map((tool) => noteDecisions(tool, decisions, readFile)),
    createDecisionTool(decisions, readFile),
  ];
}

/** The tool with which the agent names a choice that it makes without the developer. */
function createDecisionTool(decisions: Decisions, readFile: ReadProjectFile): Tool {
  const tool = defineTool({
    description: DESCRIPTION,
    execute: async (...call) => {
      const [, { otherWays, quote, reason, title, way }] = call;
      const proof = quote === undefined ? undefined : await findQuote(quote, readFile);
      const decision: NewDecision = {
        basis: proof === undefined ? 'guess' : 'read',
        proof: proof ?? '',
        reason: toPlainLine(reason),
        title: toPlainLine(title),
        ways: [way, ...otherWays].map((one) => toPlainLine(one)),
      };
      const text = `Saved as ${decisions.add(decision)}.`;
      return { content: [{ text, type: 'text' }], details: undefined };
    },
    // A change in the same answer comes after it, so that the change can name it.
    executionMode: 'sequential',
    label: 'Decision',
    name: 'decision',
    parameters: object({
      otherWays: array(string(), {
        description: 'The other real ways, each in under 8 words. At least one.',
        minItems: 1,
      }),
      quote: optional(
        object(
          {
            file: string({ description: 'The path of the file, from the top of the project' }),
            text: string({ description: 'One line of it, copied exactly' }),
          },
          { description: 'The line of a file that asks for this way. Leave it out for a guess.' },
        ),
      ),
      reason: string({ description: 'Why you go this way, in one sentence' }),
      title: string({ description: 'What you chose, in under 12 words' }),
      way: string({ description: 'The same way in under 8 words, to stand next to the others' }),
    }),
  });
  return { ...tool, prepareArguments: mendQuote };
}

/** The agent often says that a file asks for something that no file says. So Udon looks. */
async function findQuote(
  { file, text }: { readonly file: string; readonly text: string },
  readFile: ReadProjectFile,
): Promise<string | undefined> {
  const wanted = toPlainLine(text);
  if (wanted.length < MIN_QUOTE_CHARS) {
    return undefined;
  }
  const content = await readOrNothing(file, readFile);
  const lines = content.split('\n');
  const index = lines.findIndex((line) => toPlainLine(line).includes(wanted));
  return index === -1 ? undefined : `${toPlainLine(file)}:${index + 1} ${wanted}`;
}
