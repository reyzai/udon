import { BoxRenderable, TextRenderable } from '@opentui/core';
import type { Renderable, RenderContext } from '@opentui/core';

import type { WatchCard } from './items.ts';
import { createName } from './name-view.ts';
import { inkOf, tintOf } from './theme.ts';
import type { Theme } from './theme.ts';

const TINT = { bar: 0.8, ground: 0.12 } as const;
const INDENT = 2;
const LEFT = 4;

/** What a watching agent told the main agent, beside the work. */
export function createWatchCard(
  { isStop, job, text }: WatchCard,
  { context, theme }: { readonly context: RenderContext; readonly theme: Theme },
): Renderable {
  const role = isStop ? 'asks' : 'works';
  const card = new BoxRenderable(context, {
    flexDirection: 'row',
    flexShrink: 0,
    marginLeft: LEFT,
  });
  const body = new BoxRenderable(context, {
    backgroundColor: tintOf(theme, TINT.ground, role),
    flexGrow: 1,
    flexShrink: 1,
    paddingLeft: INDENT,
    paddingRight: INDENT,
  });
  const more = [isStop ? 'stopped the step' : 'has a note'];
  body.add(createName({ more, name: job, role }, { context, theme }));
  body.add(new TextRenderable(context, { content: text, fg: inkOf(theme) }));
  card.add(
    new BoxRenderable(context, {
      backgroundColor: tintOf(theme, TINT.bar, role),
      flexShrink: 0,
      width: 1,
    }),
  );
  card.add(body);
  return card;
}
