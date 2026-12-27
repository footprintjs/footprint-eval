import { useCallback, useMemo, type KeyboardEvent } from 'react';

import { lettersOf } from '../cut.js';
import { layoutOf, nextTile } from '../layout.js';
import { Heads } from './Heads.js';
import { Row } from './Row.js';
import type { MapProps } from './VerdictMap.js';

/** The tile that is open. */
export interface Chosen {
  readonly id: string;
  readonly column: number;
  readonly version: number;
}

const longest = (texts: readonly string[]): number => texts.reduce((most, text) => Math.max(most, lettersOf(text)), 0);

/** The map at a known width. */
export function Drawing({ data, map: { slots, rows }, chosen, choose, room }: MapProps & { readonly room: number }) {
  // Kept until something in it changes, so that a press draws only the rows it changes.
  const layout = useMemo(() => {
    const names = data.versions.length === 1 ? data.columns : data.versions.map(({ name }) => name);
    return layoutOf(room, { columns: data.columns.length, versions: data.versions.length, rows: rows.length, question: longest(rows.map(({ question }) => question)), name: longest(names), percents: rows.some(({ tiles }) => tiles.some((tile) => tile?.mark.endsWith('%'))) });
  }, [data, rows, room]);
  const open = useCallback((id: string, slot: number) => choose({ id, column: slots[slot]!.column, version: slots[slot]!.version }), [choose, slots]);
  const slotOpen = slots.findIndex(({ column, version }) => column === chosen.column && version === chosen.version);
  const rowOpen = rows.findIndex(({ id }) => id === chosen.id);
  // A version that was not asked has no tile here. The tab key then stops at the first one of the question.
  const stop = rows[rowOpen]?.tiles[slotOpen] ? slotOpen : (rows[rowOpen]?.tiles.findIndex((tile) => tile !== undefined) ?? -1);

  /** The map is one stop for the tab key. Inside it, the arrow keys go from tile to tile. */
  function move(event: KeyboardEvent<SVGSVGElement>): void {
    const to = nextTile(event.key, rowOpen, stop, (row, slot) => rows[row] && slots[slot] && rows[row].tiles[slot] !== undefined);
    if (to === undefined) return;
    event.preventDefault();
    open(rows[to[0]]!.id, to[1]);
    event.currentTarget.querySelector<SVGElement>(`[data-at="${to.join('-')}"]`)?.focus();
  }

  return (
    <svg width={layout.width} height={layout.height} role="group" aria-label="What was objected to, question by question" onKeyDown={move}>
      <Heads data={data} slots={slots} layout={layout} open={slotOpen} />
      {rows.map((row, at) => <Row key={row.id} row={row} at={at} data={data} slots={slots} layout={layout} isOpen={at === rowOpen} open={at === rowOpen ? slotOpen : -1} stop={at === rowOpen ? stop : -1} choose={open} />)}
    </svg>
  );
}
