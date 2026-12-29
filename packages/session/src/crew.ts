import type { WatchJob } from '@udon/config';
import type { UdonEvent } from '@udon/events';

import { AgentStream } from './agent-stream.ts';
import { Dispute } from './dispute.ts';
import { readImages } from './dropped-images.ts';
import { runTurn } from './run-turn.ts';
import type { TurnResult } from './run-turn.ts';
import { StreamWatcher } from './stream-watcher.ts';
import type { Finding } from './stream-watcher.ts';
import { findWatchModel } from './watch-model.ts';
import type { WatchModels } from './watch-model.ts';
import { writeWatchNotes } from './watch-note.ts';

/** The agent can disagree with a watcher. After so many stops in one turn, the developer decides. */
const MAX_STOPS = 3;
const MAX_ROUNDS = 3;
const MS_PER_SECOND = 1000;

type WatchNote = Omit<Extract<UdonEvent, { type: 'watch_note' }>, 'type'>;

export interface CrewOptions extends WatchModels {
  readonly onEvent: (event: UdonEvent) => void;
  /** The turn does not end before the watchers have read it, but it waits only so many seconds. */
  readonly watchWait: number;
}

/** The agents that watch the main agent. Their notes reach it while it works. */
export class Crew {
  readonly #options: CrewOptions;
  readonly #stream: AgentStream;
  readonly #closing = new AbortController();
  readonly #dispute: Dispute;
  #watchers: readonly StreamWatcher[] = [];
  #focus: string | undefined;
  /** The agent gets these when its work has stopped. */
  #pending: WatchNote[] = [];
  #stops = 0;
  /** How often notes have started the agent again after its last words. */
  #rounds = 0;
  #isTurnOpen = false;
  /** Ends the wait for the watchers at the end of a turn. */
  #hurry = new AbortController();

  public constructor(options: CrewOptions) {
    this.#options = options;
    this.#stream = new AgentStream(options.pi);
    this.#dispute = new Dispute(options.pi);
  }

  /** Ends with the session. */
  public get signal(): AbortSignal {
    return this.#closing.signal;
  }

  /** Lets the agents of these jobs watch from now on. */
  public async start(jobs: readonly WatchJob[]): Promise<void> {
    const { onEvent, pi } = this.#options;
    const found = await Promise.all(
      jobs.map(async (job) => ({ job, model: await findWatchModel(job, this.#options) })),
    );
    for (const watcher of this.#watchers) {
      watcher.close();
    }
    this.#watchers = found.flatMap(({ job, model }) =>
      model === undefined
        ? []
        : [
            new StreamWatcher({
              job,
              model,
              onFailure: (reason) => {
                this.#warn(
                  `"${job.name}" has not checked the last part of the work, and tries again with the next step. The reason: ${reason}`,
                );
              },
              onFinding: (finding) => {
                this.#tell(job, finding);
              },
              pi,
              stream: this.#stream,
            }),
          ],
    );
    this.focus(this.#focus);
    const names = found.filter(({ model }) => model !== undefined).map(({ job }) => job.name);
    const missing = found.filter(({ model }) => model === undefined).map(({ job }) => job);
    if (jobs.length > 0) {
      const problem = missing
        .map(
          ({ models, name }) =>
            `"${name}" does not watch, because "${models.join('", "')}" is not connected or not allowed for this project.`,
        )
        .join('\n');
      onEvent({ names, problem, type: 'watchers' });
    }
  }

  /**
   * Gives the main agent the notes of Udon, and then a message of the developer. The turn goes on
   * while a watching agent has a note for it.
   */
  public async run(message: string | undefined, notes: string): Promise<TurnResult> {
    const { pi } = this.#options;
    if (message !== undefined) {
      this.expect(message);
    }
    this.#pending = [];
    this.#stops = 0;
    this.#rounds = 0;
    this.#dispute.reset();
    this.#isTurnOpen = true;
    this.#hurry = new AbortController();
    let result = await runTurn(pi, notes + (message ?? ''), await readImages(message ?? ''));
    while (result.outcome !== 'failed') {
      const found = await this.#takeNotes();
      if (found === undefined) {
        break;
      }
      result = await runTurn(pi, found);
    }
    this.#isTurnOpen = false;
    return result;
  }

  /** Only those that follow this job watch from now on. Without a job, all of them do. */
  public focus(job?: string): void {
    this.#focus = job;
    for (const watcher of this.#watchers) {
      watcher.follow(job);
    }
  }

  /** The developer wrote this, and the agent gets it soon. The watchers may trust only that. */
  public expect(message: string): void {
    this.#stream.expect(message);
  }

  /** The developer has something to say, so the end of the turn does not wait for the watchers. */
  public hurry(): void {
    this.#hurry.abort();
  }

  /** The developer stops the work, so no note may start it again. */
  public readonly abort = async (): Promise<void> => {
    this.#isTurnOpen = false;
    this.hurry();
    await this.#options.pi.abort();
  };

  public close(): void {
    this.#isTurnOpen = false;
    this.hurry();
    this.#closing.abort();
    this.#stream.close();
    this.#dispute.close();
    for (const watcher of this.#watchers) {
      watcher.close();
    }
  }

  /** What the agent has to hear before the turn can end. */
  async #takeNotes(): Promise<string | undefined> {
    if (this.#pending.length === 0 && this.#isTurnOpen) {
      const reading = new Set(this.#watchers);
      const all = Promise.all(
        this.#watchers.map(async (watcher) => {
          await watcher.settle();
          reading.delete(watcher);
        }),
      );
      const late = AbortSignal.timeout(this.#options.watchWait * MS_PER_SECOND);
      await Promise.race([all, whenAborted(AbortSignal.any([this.#hurry.signal, late]))]);
      if (late.aborted && reading.size > 0) {
        const names = [...reading].map(({ name }) => name).join(', ');
        this.#options.onEvent({
          isCalm: true,
          names: [],
          problem: `The turn is over, and these watchers still read its last part: ${names}`,
          type: 'watchers',
        });
      }
    }
    if (this.#pending.length === 0 || !this.#isTurnOpen) {
      return undefined;
    }
    const notes = this.#pending
      .splice(0)
      .filter(({ isStop, job }) => isStop || !this.#dispute.hasAnswer(job));
    const isStop = notes.some((note) => note.isStop);
    if (notes.length === 0 || (!isStop && this.#rounds >= MAX_ROUNDS)) {
      return undefined;
    }
    this.#rounds += 1;
    return writeWatchNotes(notes);
  }

  #warn(problem: string): void {
    this.#options.onEvent({ names: [], problem, type: 'watchers' });
  }

  #tell({ canStop, name }: WatchJob, finding: Finding): void {
    const { onEvent, pi } = this.#options;
    const isStop =
      canStop && finding.isStop && this.#isTurnOpen && this.#stops < MAX_STOPS && pi.isStreaming;
    const note = { isStop, job: name, text: finding.text };
    onEvent({ ...note, type: 'watch_note' });
    if (!this.#isTurnOpen) {
      return;
    }
    if (isStop) {
      this.#stops += 1;
      this.#pending.push(note);
      void pi.abort();
      return;
    }
    if (this.#dispute.hasAnswer(name)) {
      // The developer reads it in the chat.
      return;
    }
    if (pi.isStreaming) {
      const content = [{ text: writeWatchNotes([note]), type: 'text' as const }];
      pi.agent.steer({ content, role: 'user', timestamp: Date.now() });
    } else {
      this.#pending.push(note);
    }
  }
}

async function whenAborted(signal: AbortSignal): Promise<boolean> {
  const { promise, resolve } = Promise.withResolvers<boolean>();
  if (signal.aborted) {
    resolve(true);
  }
  signal.addEventListener('abort', () => {
    resolve(true);
  });
  return promise;
}
