import { memo } from 'react';
import { keyActivates } from 'vizfootprint/ui/primitives';

import { cut } from '../cut.js';
import type { PageData } from '../data.js';
import type { Layout } from '../layout.js';
import type { MapRow, Slot, Tile } from '../map.js';

interface Props {
  readonly row: MapRow;
  readonly at: number;
  readonly data: PageData;
  readonly slots: readonly Slot[];
  readonly layout: Layout;
  readonly isOpen: boolean;
  /** The open tile of this row, and the one where the tab key stops. Each is -1 when it is not in this row. */
  readonly open: number;
  readonly stop: number;
  readonly choose: (id: string, slot: number) => void;
}

/** One run in five that was objected to is already well visible, and all five are as dark as it gets. */
const strength = ({ kind, share }: Tile): string => (kind === 'fine' ? '' : `${String(Math.round(25 + share * 75))}%`);

/** One question and its tiles. It is drawn again only when something in it changes, so a long map stays quick. */
export const Row = memo(function Row({ row: { id, question, tiles }, at, data, slots, layout: { width, x, slot: wide, rowHeight, rowsAt, stacked, letters }, isOpen, open, stop, choose }: Props) {
  const top = rowsAt + at * rowHeight;
  const tileTop = top + rowHeight - 25;
  return (
    <g className={isOpen ? 'row chosen' : 'row'}>
      <rect className="band" x={0} y={top} width={width} height={rowHeight - 1} />
      <text className="question" x={6} y={stacked ? top + 15 : top + 17}>{cut(question, letters)}<title>{question}</title></text>
      {tiles.map((tile, slot) => {
        if (tile === undefined) return null;
        const { column, version } = slots[slot]!;
        const name = `${data.versions.length === 1 ? '' : `${data.versions[version]!.name}, `}${data.columns[column]!}: ${tile.words.slice(2)}. ${question}`;
        const press = (): void => choose(id, slot);
        return (
          <g key={slot} data-at={`${String(at)}-${String(slot)}`} className={`tile ${tile.kind === 'cannot tell' ? 'open' : tile.kind}${tile.share > 0.65 ? ' strong' : ''}`} role="button" aria-label={name} aria-pressed={slot === open} tabIndex={slot === stop ? 0 : -1} onClick={press} onKeyDown={keyActivates(press)}>
            <title>{name}</title>
            <rect x={x(slot)} y={tileTop} width={wide - 3} height={22} rx={3} style={{ '--strength': strength(tile) } as object} />
            {tile.open !== undefined && <rect className="edge" x={x(slot)} y={tileTop + 17} width={Math.max((wide - 3) * tile.open, 4)} height={5} />}
            <text x={x(slot) + (wide - 3) / 2} y={tileTop + (tile.open === undefined ? 15 : 13)} textAnchor="middle">{tile.mark}</text>
          </g>
        );
      })}
    </g>
  );
});
