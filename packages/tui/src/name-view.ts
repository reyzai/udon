import { BoxRenderable, TextAttributes, TextRenderable } from '@opentui/core';
import type { Renderable, RenderContext } from '@opentui/core';

import { inkOf, onColor, STRENGTH, tintOf } from './theme.ts';
import type { Role, Theme } from './theme.ts';

export interface Look {
  readonly context: RenderContext;
  readonly theme: Theme;
}

export interface Name {
  readonly name: string;
  readonly more: readonly string[];
  readonly role: Role;
}

/** Who wrote the words below. The name has a full ground, because some terminals change the color of text. */
export function createName({ more, name, role }: Name, { context, theme }: Look): Renderable {
  const rest = more.filter((one) => one !== '').join('  ');
  const line = new BoxRenderable(context, { flexDirection: 'row', flexShrink: 0, width: '100%' });
  line.add(
    new TextRenderable(context, {
      attributes: TextAttributes.BOLD,
      bg: tintOf(theme, 1, role),
      content: ` ${name} `,
      fg: onColor(theme, role),
      flexShrink: 0,
    }),
  );
  line.add(
    new TextRenderable(context, {
      // The ground of the name ends with a space of its own.
      content: ` ${rest}`,
      fg: inkOf(theme, STRENGTH.faint),
      flexShrink: 1,
    }),
  );
  return line;
}
