import { BoxRenderable, TextAttributes, TextRenderable } from '@opentui/core';
import type { Renderable, RenderContext } from '@opentui/core';
import { listDropped, OWN_COMMAND, readAuthor, showDropped } from '@udon/events';

import { createPictures } from './dropped-view.ts';
import type { Item, Message } from './items.ts';
import { inkOf, onColor, STRENGTH, textOf, tintOf } from './theme.ts';
import type { Theme } from './theme.ts';

const TINT = { bar: 0.8, ground: 0.2 } as const;
const INDENT = 2;

interface Look {
  readonly context: RenderContext;
  readonly theme: Theme;
}

interface Name {
  readonly who: keyof typeof COLORS;
  readonly name: string;
  readonly more: readonly string[];
}

/**
 * Everybody who writes has a color, and the name stands at the same place above the words.
 * A terminal that forces its own colors on text often makes `info` and the ink the same color. So
 * the words of the developer have `accent`, and each name stands on a ground of its color.
 */
const COLORS = { guest: 'works', udon: 'info', you: 'accent' } as const;

/** What a person or a guest wrote: a bar and a ground in their color, and their name. */
export function createMessage(message: Message, look: Look): Renderable {
  const { context, theme } = look;
  const { guest, isPerson = false, text } = readAuthor(message.text);
  const who = guest === undefined ? 'you' : 'guest';
  const card = new BoxRenderable(context, { flexDirection: 'row', flexShrink: 0, width: '100%' });
  const body = new BoxRenderable(context, {
    backgroundColor: tintOf(theme, TINT.ground, COLORS[who]),
    flexGrow: 1,
    flexShrink: 1,
    paddingLeft: INDENT,
    paddingRight: INDENT,
  });
  const role = isPerson ? 'a guest of this session' : 'an agent at your screen';
  body.add(
    createName(
      {
        more: [guest === undefined ? '' : role, describeState(message)],
        name: guest ?? message.owner,
        who,
      },
      look,
    ),
  );
  body.add(
    new TextRenderable(context, {
      content: showDropped(text),
      fg: textOf(theme, COLORS[who], TINT.ground),
    }),
  );
  const pictures = createPictures(context, theme, listDropped(text));
  pictures.marginTop = 1;
  body.add(pictures);
  if (message.quickAnswer !== undefined || (message.isAside && message.isWaiting)) {
    const answer = new BoxRenderable(context, { flexShrink: 0, marginTop: 1 });
    answer.add(
      createName({ more: ['a quick answer from a small model'], name: 'udon', who: 'udon' }, look),
    );
    answer.add(
      new TextRenderable(context, { content: message.quickAnswer ?? '…', fg: inkOf(theme) }),
    );
    body.add(answer);
  }
  card.add(
    new BoxRenderable(context, {
      backgroundColor: tintOf(theme, TINT.bar, COLORS[who]),
      flexShrink: 0,
      width: 1,
    }),
  );
  card.add(body);
  return card;
}

/** What happened to a message that came while Udon worked. */
function describeState({ isAside, isWaiting }: Message): string {
  if (isWaiting) {
    return 'waits, Udon reads it after this step';
  }
  return isAside ? 'Udon has read it' : '';
}

/** The name of Udon above the first thing that it says or does after somebody else. */
export function addUdonName(view: Renderable, look: Look): Renderable {
  const box = new BoxRenderable(look.context, { flexShrink: 0, width: '100%' });
  box.add(createName({ more: [], name: 'udon', who: 'udon' }, look));
  box.add(view);
  return box;
}

function createName({ more, name, who }: Name, { context, theme }: Look): Renderable {
  const rest = more.filter((one) => one !== '').map((one) => `  ${one}`);
  const line = new BoxRenderable(context, { flexDirection: 'row', flexShrink: 0, width: '100%' });
  line.add(
    new TextRenderable(context, {
      attributes: TextAttributes.BOLD,
      bg: tintOf(theme, 1, COLORS[who]),
      content: ` ${name} `,
      fg: onColor(theme, COLORS[who]),
      flexShrink: 0,
    }),
  );
  line.add(
    new TextRenderable(context, {
      content: rest.join(''),
      fg: inkOf(theme, STRENGTH.faint),
      flexShrink: 1,
    }),
  );
  return line;
}

/** Udon starts to talk or to work here, after somebody else. */
export function startsReply(items: readonly Item[], index: number): boolean {
  const item = items[index];
  if (item === undefined || !isReply(item)) {
    return false;
  }
  const before = items
    .slice(0, index)
    .findLast(({ kind }) => kind === 'message' || kind === 'answer' || kind === 'action');
  return before === undefined || !isReply(before);
}

function isReply(item: Item): boolean {
  return item.kind === 'answer' || (item.kind === 'action' && item.tool !== OWN_COMMAND);
}
