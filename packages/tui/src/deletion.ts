import { IN_PLACE } from '@udon/events';

import type { EarlierSession } from './backend.ts';
import type { CommandHost } from './command-host.ts';
import { cut, toLine } from './text.ts';

const TITLE_LENGTH = 40;

export interface DeletionEvents {
  /** Shows a question, a step or a problem. Empty when there is nothing to say. */
  readonly tell: (text: string) => void;
  readonly onDeleted: () => Promise<void>;
}

/** Ctrl+X on a session in a list. The second one deletes it, with all that belongs to it. */
export class Deletion {
  readonly #host: CommandHost;
  readonly #events: DeletionEvents;
  #asked: string | undefined;
  #isBusy = false;

  public constructor(host: CommandHost, events: DeletionEvents) {
    this.#host = host;
    this.#events = events;
  }

  /** Another key is a no. */
  public forget(): void {
    if (this.#asked !== undefined) {
      this.#asked = undefined;
      this.#events.tell('');
    }
  }

  public press(session: EarlierSession | undefined): void {
    if (session === undefined || this.#isBusy) {
      return;
    }
    const title = cut(toLine(session.title), TITLE_LENGTH);
    if (this.#asked !== session.id) {
      this.#asked = session.id;
      const parts = nameParts(session);
      this.#events.tell(
        `Delete "${title}"${parts === '' ? '' : ` with ${parts}`}? ctrl+x again deletes it for good`,
      );
      return;
    }
    this.#asked = undefined;
    this.#events.tell(`Deletes "${title}"`);
    void this.#delete(session.id);
  }

  async #delete(id: string): Promise<void> {
    const { backend, startSession, talk } = this.#host;
    this.#isBusy = true;
    let problem = '';
    try {
      if (id === talk.sessionId) {
        await startSession();
      }
      await backend.deleteSession(id);
    } catch (error) {
      problem = `Not deleted: ${error instanceof Error ? error.message : String(error)}`;
    }
    this.#isBusy = false;
    this.#events.tell(problem);
    await this.#events.onDeleted();
  }
}

/** Work that is only there goes too, so the question names it. */
function nameParts({ isCopy, sandbox }: EarlierSession): string {
  if (sandbox !== null && sandbox !== IN_PLACE) {
    return 'its sandbox and the work that is only there';
  }
  return isCopy ? 'its copy and the work that is only there' : '';
}
