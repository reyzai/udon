import { IN_PLACE } from '@udon/events';
import type { Mode } from '@udon/events';

import type { OpenPort, Place } from './backend.ts';
import { describeCheck } from './check-words.ts';
import { countDecisions, findOpen } from './decision-words.ts';
import type { Facts } from './facts.ts';
import { nameFleet } from './fleet-words.ts';
import { nameFlow } from './flow-words.ts';
import type { Label } from './status.ts';
import { cut } from './text.ts';

const FULL_PERCENT = 100;
const NAME_WIDTH = 24;

/** The places of these icons in each Nerd Font. */
const ICONS = {
  branch: '\uE0A0',
  folder: '\uF07B',
  model: '\uEC10',
  ports: '\uF1E6',
  sandbox: '\uF1B2',
} as const;

/** What the lines under the message box are about. */
export interface Standing {
  readonly mode: Mode;
  readonly model: string;
  /** The name of the session. Empty when it has none. */
  readonly name: string;
  readonly branch: string | undefined;
  readonly facts: Facts;
  /** How many agents use this screen. Missing when it is not shared. */
  readonly guests: number | undefined;
  readonly hasIcons: boolean;
  /** The provider. Null when the session works in the folder of the developer. */
  readonly sandbox: string | null;
  /** The new place, while the session moves. */
  readonly movesTo: string | undefined;
  /** Missing until the machine has answered. */
  readonly place: Place | undefined;
}

/** The first line: the model, the branch and what the session used. */
export function createSessionLabels({
  branch,
  facts,
  guests,
  mode,
  model,
  name,
  sandbox,
}: Standing): readonly Label[] {
  const { contextPercent = 0, sessionPercent, weekPercent } = facts;
  return [
    ...(name === ''
      ? []
      : [{ command: 'rename', role: 'accent', text: cut(name, NAME_WIDTH) } as const]),
    { icon: ICONS.model, role: 'info', text: model },
    ...(branch === undefined ? [] : [{ icon: ICONS.branch, role: 'ok', text: branch } as const]),
    ...createMode(facts.mode ?? mode, sandbox),
    ...createGuests(guests),
    ...createPeople(facts),
    createLimit('context', contextPercent, 'works'),
    ...createFlow(facts),
    ...createFleet(facts),
    ...createDecisions(facts),
    ...createCheck(facts),
    ...(sessionPercent === undefined ? [] : [createLimit('session', sessionPercent)]),
    ...(weekPercent === undefined ? [] : [createLimit('week', weekPercent)]),
  ];
}

/** In a sandbox with a copy, the mode does not count. */
function createMode(mode: Mode, sandbox: string | null): readonly Label[] {
  return sandbox === null || sandbox === IN_PLACE
    ? [{ command: 'mode', role: mode === 'free' ? 'ink' : 'ok', text: `${mode} mode` }]
    : [];
}

/** The developer must always see that others can use the screen. */
function createGuests(guests: number | undefined): readonly Label[] {
  if (guests === undefined) {
    return [];
  }
  return [
    guests === 0
      ? { command: 'share', role: 'works', text: '◌ shared' }
      : {
          command: 'share',
          role: 'asks',
          text: `◉ ${guests === 1 ? 'an agent' : `${guests} agents`} here`,
        },
  ];
}

/** The people that the developer invited, and that look now. */
function createPeople({ guests = [] }: Facts): readonly Label[] {
  if (guests.length === 0) {
    return [];
  }
  const names = guests.map(({ mayWrite, name }) => (mayWrite ? `${name} writes` : name));
  return [{ role: 'asks', text: `◉ ${cut(names.join(', '), NAME_WIDTH)} here` }];
}

/** How far the jobs of a flow are. */
function createFlow({ flow }: Facts): readonly Label[] {
  const label = flow === undefined ? undefined : nameFlow(flow);
  return label === undefined ? [] : [{ command: 'flow', ...label }];
}

/** How many parts of a fleet are ready. */
function createFleet({ fleet }: Facts): readonly Label[] {
  const label = nameFleet(fleet);
  return label === undefined ? [] : [{ command: 'fleet', ...label }];
}

/** The last check in a clean sandbox. */
function createCheck({ check }: Facts): readonly Label[] {
  if (check === undefined) {
    return [];
  }
  const { role, sign, word } = describeCheck(check);
  const isOld = check.isOld && check.state !== 'runs';
  return [{ command: 'check', role, text: `${sign} check ${isOld ? 'is old' : word}` }];
}

/** Those that wait for the developer. */
function createDecisions({ decisions = [] }: Facts): readonly Label[] {
  const open = findOpen(decisions);
  if (open.length === 0) {
    return [];
  }
  const role = open.every(({ basis }) => basis === 'tried') ? 'ok' : 'works';
  return [{ command: 'decisions', role, text: `◆ ${countDecisions(open.length)}` }];
}

/** Where a session works, in a few words. */
export function namePlace({
  isCopy = false,
  sandbox,
}: {
  readonly isCopy?: boolean | undefined;
  readonly sandbox: string | null;
}): string {
  if (sandbox !== null) {
    return sandbox.replace(':', ' · ');
  }
  return isCopy ? 'no sandbox · copy' : 'no sandbox';
}

/** The second line: the sandbox and what its machine has. Without one, the developer must see that. */
export function createMachineLabels({
  facts,
  movesTo,
  place,
  sandbox,
}: Standing): readonly Label[] {
  if (movesTo !== undefined) {
    return [{ icon: ICONS.sandbox, role: 'works', text: `moves to ${movesTo}` }];
  }
  if (sandbox === null) {
    return [
      {
        icon: ICONS.folder,
        role: 'ink',
        text: namePlace({ isCopy: facts.isCopy, sandbox }),
      },
    ];
  }
  const { cpuPercent, memory, ports = [] } = place?.sandbox?.machine ?? {};
  return [
    { icon: ICONS.sandbox, role: 'accent', text: namePlace({ sandbox }) },
    ...(cpuPercent === undefined ? [] : [createLimit('cpu', cpuPercent)]),
    ...(memory === undefined
      ? []
      : [createLimit('memory', (1 - memory.free / memory.total) * FULL_PERCENT)]),
    ...createPorts(ports),
  ];
}

/** One port has a name. Of more, only the number fits, and `/ports` shows them. */
function createPorts(ports: readonly OpenPort[]): readonly Label[] {
  const [first] = ports;
  if (first === undefined) {
    return [];
  }
  const text = ports.length === 1 ? namePort(first) : `${ports.length} ports`;
  return [{ command: 'ports', icon: ICONS.ports, role: 'ok', text }];
}

/** Says it when the port has another number on this computer. */
export function namePort({
  localPort,
  port,
}: {
  readonly localPort?: number | undefined;
  readonly port: number;
}): string {
  return localPort === undefined || localPort === port ? `:${port}` : `:${port}→${localPort}`;
}

function createLimit(name: string, percent: number, role: 'ink' | 'works' = 'ink'): Label {
  return { percent, role, text: `${name} ${Math.round(percent)}%` };
}
