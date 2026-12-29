import { clean, readAuthor } from '@udon/events';
import type { Piece } from '@udon/events';

import { nameLive } from './actions.ts';
import type { Paint } from './brush.ts';
import type { Item } from './items.ts';
import { STRENGTH } from './theme.ts';

/** A line of what an agent does now. */
export interface PieceLine {
  readonly paint: Paint;
  readonly text: string;
}

/** The chat has the rest of what the lead did. */
const LEAD_ITEMS = 20;
/** The start says what the lead wants, and the end of a result says how it went. */
const LEAD_LINES = 6;
const LEAD_SIGN = '│ ';
const THOUGHT_SIGN = '┊ ';
const RESULT_LINES = 5;
const TARGET = /^(?:command|path|pattern): (?<target>.*)$/mu;
const FIELD = /^(?:(?:edits|\d+): )*(?<name>command|content|newText|oldText|path|pattern): ?/u;
const QUIET: Paint = { strength: STRENGTH.quiet };
const FAINT: Paint = { strength: STRENGTH.faint };
const PAINTS: Readonly<Record<string, Paint>> = {
  newText: { role: 'ok' },
  oldText: { role: 'asks', strength: STRENGTH.quiet },
};
const SIGNS: Readonly<Record<string, string>> = { newText: '+ ', oldText: '- ' };

export interface PieceCall {
  readonly tool: string;
  readonly target: string;
}

/** Reads a tool call, also while the agent still writes it. */
export function readCall(text: string): PieceCall {
  const [tool = ''] = text.split('\n', 1);
  return { target: clean(TARGET.exec(text)?.groups?.['target'] ?? ''), tool: clean(tool) };
}

/** Shows the last things that an agent did, and at the end what it writes now. */
export function describePieces(
  pieces: readonly Piece[],
  { height, width }: { readonly height: number; readonly width: number },
): readonly PieceLine[] {
  const lines: PieceLine[] = [];
  let isResult = false;
  for (const piece of pieces.toReversed()) {
    if (lines.length >= height) {
      break;
    }
    const some = describePiece(piece, width);
    // Air between two things, but a result belongs to its call.
    const isJoined = lines.length === 0 || some.length === 0 || isResult;
    lines.unshift(...some, ...(isJoined ? [] : [{ paint: FAINT, text: '' }]));
    isResult = piece.kind === 'result';
  }
  return lines.slice(-height);
}

function describePiece({ isOpen, kind, text }: Piece, width: number): readonly PieceLine[] {
  const shown = clean(text).trim();
  switch (kind) {
    case 'developer':
    case 'lead': {
      const { guest, text: said } = kind === 'lead' ? { text: shown } : readAuthor(shown);
      const lines = wrap(said, width - LEAD_SIGN.length);
      const more = lines.length > LEAD_LINES ? ['…'] : [];
      return [
        nameSpeaker(kind, isOpen, guest),
        ...[...lines.slice(0, LEAD_LINES), ...more].map((line) => ({
          paint: QUIET,
          text: `${LEAD_SIGN}${line}`,
        })),
      ];
    }
    case 'message': {
      return wrap(shown, width).map((line) => ({ paint: {}, text: line }));
    }
    case 'thinking': {
      return [
        { paint: { isBold: true, strength: STRENGTH.quiet }, text: isOpen ? 'thinks' : 'thought' },
        ...wrap(shown, width - THOUGHT_SIGN.length).map((line) => ({
          paint: QUIET,
          text: `${THOUGHT_SIGN}${line}`,
        })),
      ];
    }
    case 'result': {
      const lines = shown.split('\n').slice(-RESULT_LINES);
      return lines.map((line) => ({ paint: FAINT, text: `  ${toCells(line)}` }));
    }
    case 'tool-call': {
      return describeCall(isOpen ? clean(text) : clean(text).trimEnd());
    }
  }
}

/** A message is open until somebody reads it. Everybody has the same color as in the chat. */
function nameSpeaker(
  kind: 'developer' | 'lead',
  isOpen: boolean,
  guest: string | undefined,
): PieceLine {
  if (kind === 'lead') {
    return { paint: { isBold: true, role: 'info' }, text: 'the lead says' };
  }
  const state = isOpen ? '   not read yet' : '';
  return guest === undefined
    ? { paint: { isBold: true, role: 'accent' }, text: `you say${state}` }
    : { paint: { isBold: true, role: 'works' }, text: `${guest} says${state}` };
}

/** The name of the call, and then the code as the agent writes it. */
function describeCall(text: string): readonly PieceLine[] {
  const { target, tool } = readCall(text);
  const lines: PieceLine[] = [
    { paint: { isBold: true, role: 'works' }, text: `${nameLive(tool)} ${target}` },
  ];
  let field = '';
  for (const line of text.split('\n').slice(1)) {
    const found = FIELD.exec(line);
    field = found?.groups?.['name'] ?? field;
    const rest = found === null ? line : line.slice(found[0].length);
    const isTarget = field === 'path' || field === 'pattern' || rest === target;
    if (!isTarget && rest !== 'edits: ') {
      const paint = PAINTS[field] ?? QUIET;
      lines.push({ paint, text: `${SIGNS[field] ?? '  '}${toCells(rest)}` });
    }
  }
  return lines;
}

function wrap(text: string, width: number): readonly string[] {
  return text === '' ? [] : Bun.wrapAnsi(text, Math.max(1, width), { hard: true }).split('\n');
}

/** A tab would move the rest of the line. */
function toCells(line: string): string {
  return line.replaceAll('\t', '  ');
}

/** The lead works in the chat, so its last things are there. */
export function readLead(items: readonly Item[]): readonly Piece[] {
  // What was said before the fleet does not belong to it.
  const start = items.findLastIndex(
    (item) => item.kind === 'message' && item.text.startsWith('/fleet '),
  );
  return items
    .slice(Math.max(0, start))
    .slice(-LEAD_ITEMS)
    .flatMap((item): readonly Piece[] => {
      if (item.kind === 'message') {
        const { isWaiting, quickAnswer, text } = item;
        const message: Piece = { isOpen: isWaiting, kind: 'developer', text };
        return quickAnswer === undefined
          ? [message]
          : [message, { isOpen: false, kind: 'message', text: quickAnswer }];
      }
      if (item.kind === 'answer') {
        return [{ isOpen: !item.isComplete, kind: 'message', text: item.text }];
      }
      if (item.kind === 'action') {
        return item.calls.map(({ target }) => ({
          isOpen: false,
          kind: 'tool-call',
          text: `${item.tool}\npath: ${target}`,
        }));
      }
      return [];
    });
}
