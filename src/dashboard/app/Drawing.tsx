import { useCallback, type KeyboardEvent } from 'react';

import { nextTile, type Layout } from '../layout.js';
import { Heads } from './Heads.js';
import { Row } from './Row.js';
import type { MapProps } from './VerdictMap.js';

/** The tile that is open. */
export interface Chosen {
  readonly id: string;
  readonly column: number;
  readonly version: number;
}

/** The map at a known width. */
export function Drawing({ data, map: { slots, rows }, chosen, choose, layout }: MapProps & { readonly layout: Layout }) {
  const open = useCallback((id: string, slot: number) => choose({ id, column: slots[slot]!.column, version: slots[slot]!.version }), [choose, slots]);
  const slotOpen = slots.findIndex(({ column, version }) => column === chosen.column && version === chosen.version);
  const rowOpen = rows.findIndex(({ id }) => id === chosen.id);

  /** The map is one stop for the tab key. Inside it, the arrow keys go from tile to tile. */
  function move(event: KeyboardEvent<SVGSVGElement>): void {
    const to = nextTile(event.key, rowOpen, slotOpen, (row, slot) => rows[row] && slots[slot] && rows[row].tiles[slot] !== undefined);
    if (to === undefined) return;
    event.preventDefault();
    open(rows[to[0]]!.id, to[1]);
    event.currentTarget.querySelector<SVGElement>(`[data-at="${to.join('-')}"]`)?.focus();
  }

  return (
    <svg width={layout.width} height={layout.height} role="group" aria-label="What was objected to, question by question" onKeyDown={move}>
      <Heads data={data} slots={slots} layout={layout} open={slotOpen} />
      {rows.map((row, at) => <Row key={row.id} row={row} at={at} data={data} slots={slots} layout={layout} open={at === rowOpen ? slotOpen : -1} choose={open} />)}
    </svg>
  );
}
