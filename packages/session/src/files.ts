import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import {
  createEditToolDefinition,
  createReadToolDefinition,
  createWriteToolDefinition,
  defineTool,
  detectSupportedImageMimeTypeFromFile,
} from '@earendil-works/pi-coding-agent';
import type {
  EditOperations,
  ReadOperations,
  WriteOperations,
} from '@earendil-works/pi-coding-agent';

import { mendEdit } from './mend-arguments.ts';
import type { AgentFiles } from './workplace.ts';

// What the results say comes from Oppi (Apache-2.0), https://github.com/huggingface/oppi.

const MAX_DIFF_CHARS = 3000;
/**
 * An agent can write a file and use it with a command in the same answer. Pi starts all calls of an
 * answer at the same moment, and then the command would not see the file.
 */
const IN_ORDER = 'sequential';

/** The file tools of Pi, with results that save the agent a second look. */
export function createFileTools(
  repo: string,
  files?: AgentFiles,
): readonly ReturnType<typeof defineTool>[] {
  const operations = files === undefined ? undefined : createOperations(files);
  return [
    createReadTool(repo, operations),
    createEditTool(repo, operations),
    createWriteTool(repo, operations),
  ];
}

/** The files of this computer, with another way to write them. */
export function createOwnFiles(write: AgentFiles['write']): AgentFiles {
  return { findImageType: detectSupportedImageMimeTypeFromFile, read: readOwn, write };
}

/** Reads a file of this computer. Gives undefined when there is none. */
export async function readOwn(name: string): Promise<Uint8Array | undefined> {
  const file = Bun.file(name);
  return (await file.exists()) ? file.bytes() : undefined;
}

type Operations = EditOperations & ReadOperations & WriteOperations;

/** Lets the tools of Pi work with files that they cannot reach themselves. */
function createOperations({ findImageType, read, write }: AgentFiles): Operations {
  // Pi asks if a file is there and then reads it. One way to the sandbox is enough for both.
  let asked: { readonly content: Buffer; readonly file: string } | undefined;
  const load = async (file: string): Promise<Buffer> => {
    const content = await read(file);
    if (content === undefined) {
      throw Object.assign(new Error(`There is no file ${file}.`), { code: 'ENOENT' });
    }
    return Buffer.from(content);
  };
  return {
    access: async (file) => {
      asked = { content: await load(file), file };
    },
    detectImageMimeType: async (file) => {
      if (findImageType !== undefined) {
        return findImageType(file);
      }
      const content = asked?.file === file ? asked.content : await load(file);
      return detectImage(content);
    },
    mkdir: async () => {
      // A write creates the folders.
    },
    readFile: async (file) => {
      const known = asked?.file === file ? asked.content : undefined;
      asked = undefined;
      return known ?? load(file);
    },
    writeFile: async (file, content) => write(file, Buffer.from(content)),
  };
}

/** Pi can only look at a file on this computer. */
async function detectImage(content: Buffer): Promise<string | null> {
  const folder = await mkdtemp(path.join(tmpdir(), 'udon-image-'));
  try {
    const file = path.join(folder, 'image');
    // It never follows a link that another program puts there first.
    await writeFile(file, content, { flag: 'wx' });
    return await detectSupportedImageMimeTypeFromFile(file);
  } finally {
    await rm(folder, { force: true, recursive: true });
  }
}

function createReadTool(repo: string, operations?: Operations): ReturnType<typeof defineTool> {
  const base = createReadToolDefinition(repo, operations && { operations });
  return defineTool({
    ...base,
    execute: async (id, input, ...rest) => {
      const result = await base.execute(id, input, ...rest);
      // Without the name, the agent mixes up two images.
      const content = result.content.map((part) =>
        part.type === 'text'
          ? { ...part, text: part.text.replace(/^Read image file/u, `Image ${input.path}`) }
          : part,
      );
      return { ...result, content };
    },
  });
}

function createEditTool(repo: string, operations?: Operations): ReturnType<typeof defineTool> {
  const base = createEditToolDefinition(repo, operations && { operations });
  const { prepareArguments: prepare } = base;
  return defineTool({
    ...base,
    ...(prepare && { prepareArguments: (input: unknown) => prepare(mendEdit(input)) }),
    execute: async (id, input, ...rest) => {
      const result = await base.execute(id, input, ...rest);
      const diff = result.details?.diff ?? '';
      const shown =
        diff.length > MAX_DIFF_CHARS
          ? `${diff.slice(0, MAX_DIFF_CHARS)}\n[The rest is left out. Read the file to see it.]`
          : diff;
      return {
        ...result,
        content: [{ text: `Edited ${input.path}. Changed lines:\n${shown}`, type: 'text' }],
      };
    },
    executionMode: IN_ORDER,
  });
}

function createWriteTool(repo: string, operations?: Operations): ReturnType<typeof defineTool> {
  const base = createWriteToolDefinition(repo, operations && { operations });
  return defineTool({
    ...base,
    execute: async (id, input, ...rest) => {
      const result = await base.execute(id, input, ...rest);
      const size = Buffer.byteLength(input.content);
      return {
        ...result,
        content: [{ text: `Wrote ${input.path} (${size} bytes).`, type: 'text' }],
      };
    },
    executionMode: IN_ORDER,
  });
}
