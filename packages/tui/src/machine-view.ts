import { Renderable } from '@opentui/core';
import type { MouseEvent, OptimizedBuffer, RenderContext } from '@opentui/core';
import { IN_PLACE } from '@udon/events';

import type { Machine, Place, Space } from './backend.ts';
import { PANEL_PADDING } from './panel.ts';
import { cut, drawSpan, toLine } from './text.ts';
import { inkOf, STRENGTH, tintOf } from './theme.ts';
import type { Role, Theme } from './theme.ts';
import { cutPath, toGigabytes } from './units.ts';

const FULL = 100;
/** From here on, a bar warns. A disk is often quite full, and that is no problem. */
const HIGH = { cpu: 80, disk: 95, memory: 90 } as const;
const GRAPH = { half: 0.5, height: 4 } as const;
const TINT = { chip: 0.3, empty: 0.09, end: 0.4, graph: 0.62, start: 0.5, touched: 0.12 } as const;
const NAME_WIDTH = 9;

/** What a click on a line does. */
export interface MachineEvents {
  readonly onCopy: (text: string) => void;
  readonly onPorts: () => void;
}

/** What the panel knows now. The machine needs a moment to answer. */
export interface MachineState {
  readonly place?: Place | undefined;
  /** How busy the CPU was, the newest at the end. In percent. */
  readonly history: readonly number[];
}

interface Side {
  readonly text: string;
  readonly role?: Role;
  readonly strength?: number;
  readonly isBold?: boolean;
}

/** Draws a sandbox: how busy its machine is, its servers and its folders. */
export class MachineView extends Renderable {
  readonly #events: MachineEvents;
  /** What a click does, by the line of the screen. */
  readonly #targets = new Map<number, () => void>();
  #theme: Theme;
  #state: MachineState = { history: [] };
  #touched = -1;
  #row = 0;

  public constructor(context: RenderContext, theme: Theme, events: MachineEvents) {
    super(context, { flexGrow: 1, flexShrink: 1, width: '100%' });
    this.#theme = theme;
    this.#events = events;
  }

  get #left(): number {
    return this.screenX + PANEL_PADDING;
  }

  get #room(): number {
    return this.width - PANEL_PADDING - PANEL_PADDING;
  }

  public show(state: MachineState): void {
    this.#state = state;
    this.requestRender();
  }

  public repaint(theme: Theme): void {
    this.#theme = theme;
    this.requestRender();
  }

  protected override onMouseEvent({ type, y: row }: MouseEvent): void {
    if (type === 'down') {
      this.#targets.get(row)?.();
    }
    const touched = type === 'out' ? -1 : row;
    if (touched !== this.#touched) {
      this.#touched = touched;
      this.requestRender();
    }
  }

  protected override renderSelf(buffer: OptimizedBuffer): void {
    this.#targets.clear();
    this.#row = this.screenY;
    const { history, place } = this.#state;
    const { sandbox } = place ?? {};
    if (place !== undefined && sandbox === undefined) {
      this.#drawOwnFolder(buffer, place);
      return;
    }
    const machine: Partial<Machine> = sandbox?.machine ?? {};
    this.#drawChip(
      buffer,
      sandbox?.name.replace(':', ' · ') ?? '…',
      `${sandbox?.isOnSharedMachine === true ? 'your computer, no wall, ' : ''}${toLine(machine.system ?? '')}`,
    );
    this.#row += 1;
    this.#drawCpu(buffer, machine.cpus, history);
    this.#drawSpace(buffer, 'memory', { role: 'info', space: machine.memory });
    this.#drawSpace(buffer, 'disk', { role: 'accent', space: machine.disk });
    if (place !== undefined && sandbox !== undefined) {
      this.#drawPorts(buffer, sandbox.machine.ports.length);
      this.#drawFolders(buffer, place.folder, sandbox.folder);
    }
  }

  #drawOwnFolder(buffer: OptimizedBuffer, { folder, hasWall = false }: Place): void {
    this.#drawChip(buffer, hasWall ? IN_PLACE : 'no sandbox', '');
    this.#row += 1;
    this.#write(buffer, { strength: STRENGTH.quiet, text: 'Udon works right in your folder:' });
    this.#drawFolder(buffer, '', folder);
    this.#row += 1;
    this.#write(buffer, {
      strength: STRENGTH.quiet,
      text: 'A project with a recipe opens in a container.',
    });
    this.#write(buffer, { strength: STRENGTH.quiet, text: 'To write one: /setup' });
  }

  /** Name and system in one line. */
  #drawChip(buffer: OptimizedBuffer, name: string, detail: string): void {
    const text = ` ${name} `;
    this.#fill(buffer, { color: tintOf(this.#theme, TINT.chip, 'accent'), width: text.length });
    this.#write(
      buffer,
      { isBold: true, text },
      { strength: STRENGTH.quiet, text: cut(detail, this.#room - text.length - 1) },
    );
  }

  #drawCpu(buffer: OptimizedBuffer, cpus: number | undefined, history: readonly number[]): void {
    const now = history.at(-1);
    this.#drawHeading(buffer, 'cpu', {
      detail: cpus === undefined ? '' : `${cpus} cores`,
      value: now === undefined ? '…' : `${Math.round(now)}%`,
    });
    this.#fill(buffer, { color: tintOf(this.#theme, TINT.empty), height: GRAPH.height });
    const shown = history.slice(-this.#room);
    const start = this.#left + this.#room - shown.length;
    for (const [index, percent] of shown.entries()) {
      this.#drawColumn(buffer, start + index, percent);
    }
    this.#row += GRAPH.height + 1;
  }

  /** A cell has two halves, so a column has twice as many steps as lines. */
  #drawColumn(buffer: OptimizedBuffer, column: number, percent: number): void {
    const steps = Math.max(1, Math.round((percent / FULL) * (GRAPH.height / GRAPH.half)));
    const full = Math.floor(steps * GRAPH.half);
    const bottom = this.#row + GRAPH.height;
    const color = tintOf(this.#theme, TINT.graph, percent >= HIGH.cpu ? 'asks' : 'works');
    buffer.fillRect(column, bottom - full, 1, full, color);
    if (full < steps * GRAPH.half) {
      drawSpan(buffer, { column, row: bottom - full - 1 }, { color, text: '▄' });
    }
  }

  #drawSpace(
    buffer: OptimizedBuffer,
    name: 'disk' | 'memory',
    { role, space }: { readonly role: Role; readonly space: Space | undefined },
  ): void {
    const used = space === undefined ? 0 : space.total - space.free;
    const part = space === undefined || space.total === 0 ? 0 : used / space.total;
    this.#drawHeading(buffer, name, {
      detail: space === undefined ? '' : `${toGigabytes(used)} of ${toGigabytes(space.total)} GB`,
      value: space === undefined ? '…' : `${Math.round(part * FULL)}%`,
    });
    const filled = Math.round(part * this.#room);
    const color = part * FULL >= HIGH[name] ? 'asks' : role;
    this.#fill(buffer, { color: tintOf(this.#theme, TINT.empty) });
    for (let cell = 0; cell < filled; cell += 1) {
      const strength = TINT.start + TINT.end * (cell / this.#room);
      buffer.fillRect(this.#left + cell, this.#row, 1, 1, tintOf(this.#theme, strength, color));
    }
    this.#row += 1 + 1;
  }

  /** There can be many, so they have a list of their own. */
  #drawPorts(buffer: OptimizedBuffer, count: number): void {
    this.#targets.set(this.#row, () => {
      this.#events.onPorts();
    });
    if (this.#row === this.#touched) {
      const color = tintOf(this.#theme, TINT.touched);
      buffer.fillRect(this.screenX, this.#row, this.width, 1, color);
    }
    this.#drawHeading(buffer, 'servers', {
      detail: '/ports shows them',
      value: count === 0 ? 'none' : String(count),
    });
    this.#row += 1;
  }

  #drawFolders(buffer: OptimizedBuffer, own: string, agent: string): void {
    this.#drawHeading(buffer, 'folders', { detail: '', value: '' });
    this.#drawFolder(buffer, 'yours', own);
    this.#drawFolder(buffer, 'agent', agent);
  }

  /** The end of a path says more than its middle. A click copies all of it. */
  #drawFolder(buffer: OptimizedBuffer, name: string, folder: string): void {
    this.#listen(buffer, 'copy', () => {
      this.#events.onCopy(folder);
    });
    const label = name === '' ? '' : name.padEnd(NAME_WIDTH);
    const room = this.#room - label.length - ' copy'.length;
    this.#write(buffer, { strength: STRENGTH.quiet, text: label }, { text: cutPath(folder, room) });
  }

  #drawHeading(
    buffer: OptimizedBuffer,
    name: string,
    { detail, value }: { readonly detail: string; readonly value: string },
  ): void {
    const right = this.#left + this.#room - value.length;
    drawSpan(
      buffer,
      { column: right, row: this.#row },
      { color: inkOf(this.#theme), isBold: true, text: value },
    );
    this.#write(buffer, { isBold: true, text: name }, { strength: STRENGTH.faint, text: detail });
  }

  /** Lights the line up under the mouse, and remembers what a click does. */
  #listen(buffer: OptimizedBuffer, hint: string, onClick: () => void): void {
    this.#targets.set(this.#row, onClick);
    if (this.#row === this.#touched) {
      const color = tintOf(this.#theme, TINT.touched);
      buffer.fillRect(this.screenX, this.#row, this.width, 1, color);
      const right = this.#left + this.#room - hint.length;
      const ink = inkOf(this.#theme, STRENGTH.quiet);
      drawSpan(buffer, { column: right, row: this.#row }, { color: ink, text: hint });
    }
  }

  #fill(
    buffer: OptimizedBuffer,
    {
      color,
      height = 1,
      width = this.#room,
    }: {
      readonly color: ReturnType<typeof tintOf>;
      readonly height?: number;
      readonly width?: number;
    },
  ): void {
    buffer.fillRect(this.#left, this.#row, width, height, color);
  }

  /** Writes a line and goes to the next one. */
  #write(buffer: OptimizedBuffer, first: Side, second?: Side): void {
    let column = this.#left;
    for (const side of [first, second]) {
      if (side !== undefined && side.text !== '') {
        const { isBold = false, role, strength, text } = side;
        const color = inkOf(this.#theme, strength, role);
        drawSpan(buffer, { column, row: this.#row }, { color, isBold, text });
        column += text.length + (text.endsWith('  ') ? 0 : 1);
      }
    }
    this.#row += 1;
  }
}
