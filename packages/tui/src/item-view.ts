import { MarkdownRenderable, SyntaxStyle } from '@opentui/core';
import type { Renderable, RenderContext } from '@opentui/core';

import { createAction } from './action-view.ts';
import { createFence } from './command-block.ts';
import { createCard } from './create-card.ts';
import { addUdonName, createMessage, startsReply } from './message-view.ts';
import { createNote } from './note-view.ts';
import { inkOf, STRENGTH } from './theme.ts';
import type { Theme } from './theme.ts';
import type { Answer, Item } from './transcript.ts';

/** What all parts of one chat share. */
export interface ItemOptions {
  readonly context: RenderContext;
  readonly theme: Theme;
  readonly syntax: SyntaxStyle;
  readonly isOpen: boolean;
  /** Things of one kind that follow each other stand together. This is the first one. */
  readonly isFirst: boolean;
  /** Somebody else wrote before it, so the name of Udon stands above. */
  readonly isReply: boolean;
  readonly onToggle: () => void;
}

/** What stands before a thing decides how it starts. */
export function placeItem(
  items: readonly Item[],
  index: number,
): Pick<ItemOptions, 'isFirst' | 'isReply'> {
  const kind = items[index]?.kind;
  const isJoined = (kind === 'action' || kind === 'note') && items[index - 1]?.kind === kind;
  const isReply = startsReply(items, index);
  // The name of Udon needs air above it.
  return { isFirst: !isJoined || isReply, isReply };
}

export function createItemView(item: Item, options: ItemOptions): Renderable {
  const view = createView(item, options);
  return options.isReply ? addUdonName(view, options) : view;
}

function createView(item: Item, options: ItemOptions): Renderable {
  switch (item.kind) {
    case 'message': {
      return createMessage(item, options);
    }
    case 'answer': {
      return createAnswer(item, options);
    }
    case 'action': {
      return createAction(item, options);
    }
    case 'note': {
      return createNote(item, options);
    }
    default: {
      return createCard(item, options);
    }
  }
}

function createAnswer({ isComplete, text }: Answer, options: ItemOptions): Renderable {
  const { context, syntax, theme } = options;
  return new MarkdownRenderable(context, {
    conceal: true,
    content: text,
    fg: inkOf(theme),
    flexShrink: 0,
    renderBlock: (block) => (block.kind === 'code' ? createFence(block, options) : undefined),
    streaming: !isComplete,
    syntaxStyle: syntax,
    width: '100%',
  });
}

/** The colors of Markdown and code. */
export function createSyntax(context: RenderContext, theme: Theme): SyntaxStyle {
  const ink = inkOf(theme);
  // Not `works`, because a terminal that forces its own colors can make it as red as a failure.
  const [accent, info, ok] = (['accent', 'info', 'ok'] as const).map((role) => ({
    fg: inkOf(theme, STRENGTH.full, role),
  }));
  const quiet = { fg: inkOf(theme, STRENGTH.quiet) };
  return SyntaxStyle.fromStyles(
    {
      comment: { ...quiet, italic: true },
      constant: { ...accent },
      default: { fg: ink },
      function: { ...info },
      keyword: { ...accent },
      'markup.heading': { ...accent, bold: true },
      'markup.italic': { fg: ink, italic: true },
      'markup.link': { ...info, underline: true },
      'markup.list': quiet,
      'markup.quote': quiet,
      'markup.raw': { ...ok },
      'markup.strong': { bold: true, fg: ink },
      number: { ...accent },
      operator: quiet,
      property: { ...accent },
      punctuation: quiet,
      string: { ...ok },
      type: { ...info },
    },
    context.nativeScene,
  );
}
