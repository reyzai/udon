import { BoxRenderable, TextRenderable } from '@opentui/core';
import type { Renderable } from '@opentui/core';
import { listDropped, OWN_COMMAND, readAuthor, showDropped } from '@udon/events';

import { createPictures } from './dropped-view.ts';
import type { Item, Message } from './items.ts';
import { createName } from './name-view.ts';
import type { Look } from './name-view.ts';
import { inkOf, textOf, tintOf } from './theme.ts';

const TINT = { bar: 0.8, ground: 0.2 } as const;
const INDENT = 2;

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
  const kind = isPerson ? 'a guest of this session' : 'an agent at your screen';
  body.add(
    createName(
      {
        more: [guest === undefined ? '' : kind, describeState(message)],
        name: guest ?? message.owner,
        role: COLORS[who],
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
      createName(
        { more: ['a quick answer from a small model'], name: 'udon', role: COLORS.udon },
        look,
      ),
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
  box.add(createName({ more: [], name: 'udon', role: COLORS.udon }, look));
  box.add(view);
  return box;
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
