import { BoxRenderable, TextRenderable } from '@opentui/core';
import type { Renderable, RenderContext } from '@opentui/core';

import type { Note, Step } from './items.ts';
import { toStyledText } from './text.ts';
import type { Span } from './text.ts';
import { inkOf, STRENGTH, tintOf } from './theme.ts';
import type { Theme } from './theme.ts';

const BAR = 0.8;
const INDENT = 2;
/** The reason of a failure is usually at the end. */
const FAILURE_LINES = 12;
const SIGNS = { failed: '✗', ready: '✓', starts: '·', stopped: '·' } as const;
const COLORS = { failed: 'asks', ready: 'ok', starts: 'works', stopped: 'ink' } as const;

export interface NoteOptions {
  readonly context: RenderContext;
  readonly theme: Theme;
  /** The notes after it join its bar. */
  readonly isFirst: boolean;
}

/** What Udon itself says, not the model. A bar and a name keep it apart from the answers. */
export function createNote(note: Note, { context, isFirst, theme }: NoteOptions): Renderable {
  const { isProblem, step, text } = note;
  const box = new BoxRenderable(context, { flexDirection: 'row', flexShrink: 0, width: '100%' });
  const body = new BoxRenderable(context, {
    flexGrow: 1,
    flexShrink: 1,
    paddingLeft: INDENT,
  });
  const add = (spans: readonly Span[]): void => {
    body.add(new TextRenderable(context, { content: toStyledText(spans), flexShrink: 0 }));
  };
  if (isFirst) {
    const faint = inkOf(theme, STRENGTH.faint);
    add([
      { color: inkOf(theme, STRENGTH.quiet), isBold: true, text: 'system' },
      { color: faint, text: step === undefined ? '' : '  sets up the sandbox' },
    ]);
  }
  if (step === undefined) {
    const color = isProblem ? inkOf(theme, STRENGTH.full, 'asks') : inkOf(theme, STRENGTH.quiet);
    add([{ color, isBold: isProblem, text }]);
  } else {
    add(describeStep(step, theme));
    if (step.state === 'failed') {
      const reason = text.split('\n').slice(-FAILURE_LINES).join('\n');
      add([{ color: inkOf(theme, STRENGTH.quiet), text: reason }]);
    }
  }
  box.add(
    new BoxRenderable(context, {
      backgroundColor: tintOf(theme, BAR, isProblem ? 'asks' : 'ink'),
      flexShrink: 0,
      width: 1,
    }),
  );
  box.add(body);
  return box;
}

function describeStep({ seconds, state, title }: Step, theme: Theme): readonly Span[] {
  const ends = { failed: 'failed', ready: `${seconds} s`, starts: '…', stopped: 'stopped' };
  return [
    {
      color: inkOf(theme, STRENGTH.full, COLORS[state]),
      isBold: true,
      text: `${SIGNS[state]} `,
    },
    { color: inkOf(theme), text: title },
    { color: inkOf(theme, STRENGTH.faint), text: `  ${ends[state]}` },
  ];
}
