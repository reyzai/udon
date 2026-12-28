import { IN_PLACE, MODES } from '@udon/events';
import type { Mode } from '@udon/events';
import { z } from 'zod';

import type { CommandHost } from './command-host.ts';
import { ListPanel } from './list-panel.ts';

const HINTS = {
  auto: 'a small model stops what is dangerous. It uses your quota',
  free: 'every step runs',
  manual: 'you say yes to each command and each change',
} as const;
const IN_SANDBOX = 'the sandbox holds the agents here. The mode counts only for services: /mode';
const saved = z.object({ mode: z.enum(MODES) });

/** What the agents may do without the developer. In a sandbox, it counts only for services, because no sandbox holds those. */
export class ModeSwitch {
  #mode: Mode;

  public constructor(settings: unknown) {
    this.#mode = saved.safeParse(settings).data?.mode ?? 'free';
  }

  public get current(): Mode {
    return this.#mode;
  }

  /** Shows all of them. */
  public open(host: CommandHost): void {
    const panel = new ListPanel(host.context, host.theme, {
      keys: 'enter chooses   esc closes',
      onChoose: ({ id }) => {
        host.close();
        void this.#use(host, MODES.find((mode) => mode === id) ?? this.#mode);
      },
      title: 'What agents may do without you',
    });
    host.open(panel);
    panel.show(
      MODES.map((mode) => ({ detail: HINTS[mode], id: mode, text: mode })),
      findMode(host, this.#mode),
    );
  }

  public next(host: CommandHost): void {
    if (isOnlyForServices(host)) {
      host.view.tell(IN_SANDBOX);
      return;
    }
    const index = (MODES.indexOf(findMode(host, this.#mode)) + 1) % MODES.length;
    void this.#use(host, MODES[index] ?? this.#mode);
  }

  async #use(host: CommandHost, mode: Mode): Promise<void> {
    this.#mode = mode;
    host.talk.transcript.setMode(mode);
    host.view.tell(isOnlyForServices(host) ? IN_SANDBOX : `${mode} mode: ${HINTS[mode]}`);
    await Promise.all([host.talk.setMode(mode), host.save()]);
  }
}

/** Another screen can have changed it, and the words of a guest make it stricter. */
function findMode({ talk }: CommandHost, own: Mode): Mode {
  return talk.transcript.facts.mode ?? own;
}

/** Behind a wall in place, the agents still change the files of the developer. */
function isOnlyForServices(host: CommandHost): boolean {
  const sandbox = findSandbox(host);
  return sandbox !== null && sandbox !== IN_PLACE;
}

/** The sandbox of the session, or the one that it gets with the first message. Null for none. */
export function findSandbox({
  backend,
  talk,
}: Pick<CommandHost, 'backend' | 'talk'>): string | null {
  const { sandbox = backend.sandbox ?? null } = talk.transcript.facts;
  return sandbox;
}
