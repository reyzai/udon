import { stat } from 'node:fs/promises';
import path from 'node:path';

import { SessionManager } from '@earendil-works/pi-coding-agent';
import { IN_PLACE, showDropped } from '@udon/events';
import type { UdonEvent } from '@udon/events';
import { openRecord } from '@udon/workspace';
import type { JobRecord, SessionRow } from '@udon/workspace';

import { readMessages } from './conversation.ts';
import { NO_SANDBOX } from './job-places.ts';
import type { OpenSessionOptions } from './options.ts';
import { readTitle as readFirst, toHistory } from './translate.ts';

/** The reason of a stop that the developer wanted. The others need them. */
export const OWN_STOP = 'You stopped this session in the middle of its work.';

export interface EarlierSession {
  readonly id: string;
  /** The name that the developer gave it, else their first message. */
  readonly title: string;
  /** All that was said, to search in. */
  readonly text: string;
  readonly usedAt: Date;
  /** Missing when the record does not know the session. */
  readonly model: string | undefined;
  /** The folder of its project. */
  readonly repo: string;
  /** The sandbox provider. Null when it has none. */
  readonly sandbox: string | null;
  /** Without a sandbox, it works in a copy of the project and not in the project itself. */
  readonly isCopy: boolean;
  /** A Udon has it open now, so no other one can open it. */
  readonly isOpen: boolean;
  /** Udon stopped it without the developer, or its process broke. */
  readonly isStopped: boolean;
  /** The developer stopped it, and wrote nothing since. */
  readonly isStoppedByYou: boolean;
  /** Its work ended without the developer, who has not looked yet. */
  readonly isReady: boolean;
}

/** The earlier sessions of a repository, the last one first. */
export async function listSessions(home: string, repo: string): Promise<readonly EarlierSession[]> {
  const sessions = await SessionManager.list(repo, findTranscripts(home));
  using record = await openRecord(home);
  return sessions.map(({ allMessagesText, firstMessage, id, modified }) =>
    describe(record, {
      id,
      model: record.findSession(id)?.model,
      repo,
      text: allMessagesText,
      title: record.findName(id) || readFirst(firstMessage),
      usedAt: modified,
    }),
  );
}

/**
 * The sessions of all projects that work or worked without the developer. A first message never
 * changes, so `firsts` keeps them for the next look.
 */
export async function listAway(
  home: string,
  firsts: Map<string, string>,
): Promise<readonly EarlierSession[]> {
  using record = await openRecord(home);
  return record.awaySessions().map(({ id, model, repo, transcript, usedAt }) => {
    const first = firsts.get(id) ?? readTitle(home, repo, transcript);
    if (first !== '') {
      firsts.set(id, first);
    }
    const title = record.findName(id) || first;
    return describe(record, { id, model, repo, text: first, title, usedAt: new Date(usedAt) });
  });
}

/** Adds what the record knows about the state. */
function describe(
  record: JobRecord,
  said: Pick<EarlierSession, 'id' | 'model' | 'repo' | 'text' | 'title' | 'usedAt'>,
): EarlierSession {
  const { id } = said;
  const isOpen = record.isSessionOpen(id);
  const away = record.findAway(id);
  const stop = record.findStop(id);
  const { folder, provider } = record.findJob(id) ?? { folder: '', provider: null };
  // The folder of a copy is in one with the name of the session.
  const isCopyInPlace = provider === IN_PLACE && path.basename(path.dirname(folder)) === id;
  return {
    ...said,
    isCopy: provider === NO_SANDBOX || isCopyInPlace,
    isOpen,
    isReady: away === 'ready',
    isStopped: stop !== undefined || (away === 'works' && !isOpen),
    isStoppedByYou: stop === OWN_STOP,
    sandbox: provider === NO_SANDBOX ? null : provider,
  };
}

function readTitle(home: string, repo: string, transcript: string): string {
  const conversation = SessionManager.open(transcript, findTranscripts(home), repo);
  const messages = conversation
    .getEntries()
    .flatMap((entry) => (entry.type === 'message' ? [entry.message] : []));
  return showDropped(
    toHistory(messages).find((event) => event.type === 'user_message')?.text ?? '',
  );
}

/** Tells what was said in a session, without opening it. */
export async function readHistory(home: string, id: string): Promise<readonly UdonEvent[]> {
  using record = await openRecord(home);
  const row = record.findSession(id);
  if (row === null) {
    return [];
  }
  const conversation = SessionManager.open(row.transcript, findTranscripts(home), row.repo);
  return toHistory(readMessages(conversation));
}

/** The name that the developer gave to a session. Empty when it has none. */
export async function readSessionName(home: string, id: string): Promise<string> {
  using record = await openRecord(home);
  return record.findName(id);
}

/** An empty name takes the old one away. */
export async function renameSession(home: string, id: string, name: string): Promise<void> {
  using record = await openRecord(home);
  record.saveName(id, name);
}

/** Finds a session of any folder by its id, or the last one of this folder with `latest`. */
export async function findSession(
  home: string,
  repo: string,
  wanted: string,
): Promise<Pick<SessionRow, 'id' | 'repo'>> {
  using record = await openRecord(home);
  const row = findEarlier(record, repo, wanted);
  if (!(await isFolder(row.repo))) {
    throw new Error(`The folder of this session is gone: ${row.repo}`);
  }
  return row;
}

async function isFolder(place: string): Promise<boolean> {
  try {
    const found = await stat(place);
    return found.isDirectory();
  } catch {
    return false;
  }
}

function findTranscripts(home: string): string {
  return path.join(home, 'state', 'transcripts');
}

export interface FoundSession {
  readonly row: SessionRow;
  readonly model: string;
  readonly conversation: SessionManager;
  readonly isNew: boolean;
}

/** Finds the session that the developer wants to go on with, or starts a new one. */
export function findOrStartSession(
  record: JobRecord,
  options: Pick<OpenSessionOptions, 'home' | 'model' | 'newId' | 'repo' | 'resume'>,
): FoundSession {
  const folder = findTranscripts(options.home);
  if (options.resume !== undefined) {
    const row = findEarlier(record, options.repo, options.resume);
    const conversation = SessionManager.open(row.transcript, folder, row.repo);
    return { conversation, isNew: false, model: options.model ?? row.model, row };
  }
  const { model, newId, repo } = options;
  if (model === undefined) {
    throw new Error('Name a model with --model <provider>/<model>.');
  }
  const conversation = SessionManager.create(
    repo,
    folder,
    newId === undefined ? {} : { id: newId },
  );
  const transcript = conversation.getSessionFile();
  if (transcript === undefined) {
    throw new Error('Pi gave no file for the conversation.');
  }
  const row = { id: conversation.getSessionId(), model, repo, transcript };
  return { conversation, isNew: true, model, row };
}

function findEarlier(record: JobRecord, repo: string, wanted: string): SessionRow {
  if (wanted === 'latest') {
    const latest = record.latestSession(repo);
    if (latest === null) {
      throw new Error(`There is no session for ${repo}.`);
    }
    return latest;
  }
  const row = record.findSession(wanted);
  if (row === null) {
    throw new Error(`There is no session ${wanted}.`);
  }
  return row;
}
