import type { RGBA } from '@opentui/core';

import { BLACK, contrast, luminance, mix, parseColor, toRgba } from './color.ts';
import type { Rgb } from './color.ts';
import collection from './themes.json' with { type: 'json' };

/** What a color says: `asks` waits for the developer, `works` is busy, `ok` is good. */
export type Role = 'accent' | 'asks' | 'info' | 'ink' | 'ok' | 'works';

/** The state of the session. The light behind the screen shows it. */
export type Mood = 'asks' | 'calm' | 'works';

/** The light from the far corner to its source. */
export type Light = readonly [far: Rgb, middle: Rgb, near: Rgb];

export interface Theme {
  readonly name: string;
  readonly isLight: boolean;
  readonly ground: Rgb;
  readonly colors: Readonly<Record<Role, Rgb>>;
  readonly lights: Readonly<Record<Mood, Light>>;
}

type Source = (typeof collection)[number];

const WHITE: Rgb = parseColor('#ffffff');
/** WCAG AAA. */
const INK_CONTRAST = 7;
const CONTRAST_STEP = 0.05;
/**
 * Between the light and the best ink. WCAG AA wants 4.5, and some terminals paint text black or
 * white below that. The rest is for the thin layers that lie over the light.
 */
const LIGHT_CONTRAST = 6.5;
/** Between a dark and a light ground. */
const LIGHT_GROUND = 0.18;
/** How much of its color the light has. On a light ground, less is enough. */
const DARK_THEME_LIGHT = { middle: 0.3, near: 0.68 } as const;
const LIGHT_THEME_LIGHT = { middle: 0.22, near: 0.55 } as const;

/** Udon's own colors. Each state has a ground of its own. */
const OWN: Theme = dimLights({
  colors: {
    accent: parseColor('#fbeecb'),
    asks: parseColor('#ff8a66'),
    info: parseColor('#8cc4d8'),
    ink: parseColor('#fff4e4'),
    ok: parseColor('#9fd3a0'),
    works: parseColor('#eab565'),
  },
  ground: parseColor('#0e1412'),
  isLight: false,
  lights: {
    asks: [parseColor('#1a0d0b'), parseColor('#7c1f12'), parseColor('#f0532b')],
    calm: [parseColor('#0e1412'), parseColor('#1d3b33'), parseColor('#5f8f6b')],
    works: [parseColor('#150f0a'), parseColor('#5a3413'), parseColor('#d9923b')],
  },
  name: 'Udon',
});

/** A small noodle shop at night: dark wood, paper lanterns, and the blue of the rain outside. */
const NIGHT_SHOP: Theme = dimLights({
  colors: {
    accent: parseColor('#ffd9a0'),
    asks: parseColor('#ff7a5c'),
    info: parseColor('#a4bcff'),
    ink: parseColor('#fff3df'),
    ok: parseColor('#a9cf8e'),
    works: parseColor('#ffbd6e'),
  },
  ground: parseColor('#140a07'),
  isLight: false,
  lights: {
    asks: [parseColor('#1a0808'), parseColor('#7c1512'), parseColor('#e8321f')],
    calm: [parseColor('#140a07'), parseColor('#4a1f12'), parseColor('#b5532c')],
    works: [parseColor('#150d06'), parseColor('#5a3413'), parseColor('#e39a3c')],
  },
  name: 'Udon Night Shop',
});

/** Udon's own colors, then the best-known themes, then the rest by name. */
export function listThemes(): readonly Theme[] {
  return [OWN, NIGHT_SHOP, ...collection.map((source) => createTheme(source))];
}

function createTheme(source: Source): Theme {
  const ground = parseColor(source.ground);
  const isLight = luminance(ground) > LIGHT_GROUND;
  const colors = {
    accent: parseColor(source.accent),
    asks: parseColor(source.asks),
    info: parseColor(source.info),
    ink: moveAway(parseColor(source.ink), {
      end: isLight ? BLACK : WHITE,
      from: ground,
      wanted: INK_CONTRAST,
    }),
    ok: parseColor(source.ok),
    works: parseColor(source.works),
  };
  const { middle, near } = isLight ? LIGHT_THEME_LIGHT : DARK_THEME_LIGHT;
  const shine = (color: Rgb): Light => [
    ground,
    mix(ground, color, middle),
    mix(ground, color, near),
  ];
  return dimLights({
    colors,
    ground,
    isLight,
    lights: { asks: shine(colors.asks), calm: shine(colors.ok), works: shine(colors.works) },
    name: source.name,
  });
}

/** Text stands on the light too, so it is never too close to the color of the text. */
function dimLights(theme: Theme): Theme {
  const [ink, dark] = theme.isLight ? [BLACK, WHITE] : [WHITE, BLACK];
  const dim = (color: Rgb): Rgb =>
    moveAway(color, { end: dark, from: ink, wanted: LIGHT_CONTRAST });
  const dimAll = ([far, middle, near]: Light): Light => [dim(far), dim(middle), dim(near)];
  const { asks, calm, works } = theme.lights;
  return { ...theme, lights: { asks: dimAll(asks), calm: dimAll(calm), works: dimAll(works) } };
}

interface Distance {
  readonly end: Rgb;
  readonly from: Rgb;
  readonly wanted: number;
}

/** Some themes have text that is hard to read. A color moves to an end until it is not. */
function moveAway(color: Rgb, { end, from, wanted }: Distance): Rgb {
  let readable = color;
  for (let amount = CONTRAST_STEP; amount <= 1; amount += CONTRAST_STEP) {
    if (contrast(readable, from) >= wanted) {
      break;
    }
    readable = mix(color, end, amount);
  }
  return readable;
}

/** Text that is less important lets more of the ground through. */
export const STRENGTH = { faint: 0.45, full: 1, quiet: 0.68 } as const;

const PANEL_INK = 0.07;

/** Text on a light ground loses its contrast sooner. */
const LIGHT_THEME_FLOOR = 0.4;

/** The color of text. */
export function inkOf(theme: Theme, strength: number = STRENGTH.full, role: Role = 'ink'): RGBA {
  const opacity = theme.isLight ? LIGHT_THEME_FLOOR + strength * (1 - LIGHT_THEME_FLOOR) : strength;
  return toRgba(theme.colors[role], opacity);
}

/** A longer text in a color of its own. It is as easy to read as the ink, also over a tint of that color. */
export function textOf(theme: Theme, role: Role, tint = 0): RGBA {
  const color = theme.colors[role];
  const from = mix(theme.ground, color, tint);
  const end = theme.isLight ? BLACK : WHITE;
  return toRgba(moveAway(color, { end, from, wanted: INK_CONTRAST }));
}

/** Text on a full ground of a color: the ground or the ink of the theme, whichever is easier to read. */
export function onColor({ colors, ground }: Theme, role: Role): RGBA {
  const color = colors[role];
  return toRgba(contrast(ground, color) >= contrast(colors.ink, color) ? ground : colors.ink);
}

/** A thin layer of color over the ground, so the light still shows. */
export function tintOf(theme: Theme, opacity: number, role: Role = 'ink'): RGBA {
  return toRgba(theme.colors[role], opacity);
}

export function panelOf(theme: Theme): RGBA {
  return toRgba(mix(theme.ground, theme.colors.ink, PANEL_INK));
}
