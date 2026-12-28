import type { Ability, AbilityAnswer } from './ability.ts';

/** One thing that an agent does in a page. `on` names an element of the last look, for example `e5`. */
export type BrowserStep =
  | { readonly do: 'back' | 'look' | 'read' | 'screenshot' }
  | { readonly do: 'click'; readonly on: string }
  | { readonly do: 'fill' | 'select'; readonly on: string; readonly text: string }
  | { readonly do: 'open'; readonly url: string }
  | { readonly do: 'press'; readonly key: string }
  | { readonly do: 'scroll'; readonly to: 'down' | 'up' }
  | { readonly do: 'wait'; readonly text: string };

/**
 * Drives a browser. It knows only these steps, so an agent in a
 * sandbox cannot use it to read a file of the developer or to run a program on their computer.
 */
export interface BrowserProvider extends Ability {
  /** The browser runs at a service, so it reaches neither this computer nor its network. */
  readonly isHosted?: boolean;
  /** The developer uses this browser too, so it is signed in where they are. */
  readonly hasLogins?: boolean;
  /**
   * Does the steps in their order, and rejects at the first one that fails. `session` keeps the
   * pages of one session apart from all others.
   */
  readonly run: (
    session: string,
    steps: readonly BrowserStep[],
    signal?: AbortSignal,
  ) => Promise<AbilityAnswer>;
  /** Closes only what this session opened. */
  readonly close: (session: string) => Promise<void>;
}
