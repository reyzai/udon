import { createBashToolDefinition, defineTool } from '@earendil-works/pi-coding-agent';
import { RECIPE_FILE } from '@udon/environment';
import type { CommandRequest } from '@udon/provider-api';
import type { JobRecord } from '@udon/workspace';

import { createFileTools, readOwn } from './files.ts';
import { hideResults } from './hide-results.ts';
import { openOutputFile } from './output.ts';
import { createRecipeTool } from './recipe-tool.ts';
import type { Workplace } from './workplace.ts';

export const DEFAULT_TIMEOUT_SECONDS = 300;
/** The agent learns the time of a command only when it was slow. */
const SLOW_SECONDS = 30;
const MS_PER_SECOND = 1000;

export interface ToolOptions {
  readonly record: JobRecord;
  readonly place: Workplace;
  readonly sessionId: string;
}

/** All tools of the agent. */
export function createTools(options: ToolOptions): readonly ReturnType<typeof defineTool>[] {
  const { files, folder, tryRecipe, writeFile } = options.place;
  const held = writeFile && { read: readOwn, write: writeFile };
  const tools = [createCommandTool(options), ...createFileTools(folder, files ?? held)];
  if (files !== undefined && tryRecipe !== undefined) {
    tools.push(
      createRecipeTool({
        save: async (text) => files.write(`${folder}/${RECIPE_FILE}`, Buffer.from(text)),
        saveOutput: createSave(options.place),
        tryRecipe,
      }),
    );
  }
  const { hide } = options.place;
  return hide === undefined ? tools : tools.map((tool) => hideResults(tool, hide));
}

/** The bash tool of the agent. The runner runs it, and the record knows each command that runs. */
function createCommandTool(options: ToolOptions): ReturnType<typeof defineTool> {
  const { folder, limits } = options.place;
  const base = createBashToolDefinition(folder);
  return defineTool({
    ...base,
    description: `Runs a bash command in the repository and gives its output. It stops after ${DEFAULT_TIMEOUT_SECONDS} seconds unless you set timeout.${limits === undefined ? '' : ` ${limits}`}`,
    execute: async (...call) => {
      const [, { command, timeout }, signal] = call;
      const output = await openOutputFile(createSave(options.place));
      const start = performance.now();
      const timeoutSeconds = timeout ?? DEFAULT_TIMEOUT_SECONDS;
      const end = await runCommand(options, {
        command,
        onOutput: output.add,
        signal,
        timeoutSeconds,
      });
      const seconds = Math.round((performance.now() - start) / MS_PER_SECOND);
      const text = (await output.finish()) || '(no output)';
      const notes = [
        describeEnd(end, timeoutSeconds),
        seconds >= SLOW_SECONDS ? `[It took ${seconds} seconds.]` : '',
      ];
      const answer = [text, ...notes].filter((line) => line !== '').join('\n');
      if (end !== 0) {
        throw new Error(answer);
      }
      return { content: [{ text: answer, type: 'text' }], details: undefined };
    },
  });
}

/** A long output goes into the sandbox, but not into the files of the project. */
function createSave({
  files,
  folder,
}: Workplace): ((content: Uint8Array) => Promise<string>) | undefined {
  return (
    files &&
    (async (content) => {
      const file = `${folder}/.git/udon/output-${Bun.randomUUIDv7()}.log`;
      await files.write(file, content);
      return file;
    })
  );
}

/** Gives the exit code, or the reason why the command did not come to its end. */
export async function runCommand(
  { place, record, sessionId }: ToolOptions,
  request: Pick<CommandRequest, 'command' | 'onOutput' | 'signal' | 'timeoutSeconds'>,
): Promise<number | string> {
  let id: number | undefined;
  let exitCode: number | null = null;
  try {
    const { env, note, problem } = (await place.prepare?.(request.signal)) ?? { env: {} };
    if (note !== undefined) {
      request.onOutput(Buffer.from(`[Udon] ${note}\n`));
    }
    if (problem !== undefined) {
      request.onOutput(Buffer.from(`[Udon] ${problem}\n[Udon] Your command ran anyway:\n`));
    }
    exitCode = await place.runner.run({
      ...request,
      cwd: place.folder,
      env: { ...place.env, ...env, PI_CODING_AGENT_DIR: undefined },
      onReady: (handle) => {
        id = record.startCommand(sessionId, request.command, handle);
      },
    });
    return exitCode;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  } finally {
    if (id !== undefined) {
      record.endCommand(id, exitCode);
    }
  }
}

function describeEnd(end: number | string, timeoutSeconds: number): string {
  if (end === 0) {
    return '';
  }
  if (typeof end === 'number') {
    return `[exit code ${end}]`;
  }
  return end.startsWith('timeout:')
    ? `[Udon stopped the command and all that it started after ${timeoutSeconds} seconds. If it needs longer, set a larger timeout. Start a server in the background, in a call of its own.]`
    : `[${end}]`;
}
