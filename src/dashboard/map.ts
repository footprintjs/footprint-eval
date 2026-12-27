import type { PageData, PageRow } from './data.js';
import { percent, worst } from './words.js';

/** One question in one version and one column. It shows the worst that was said, so that no trouble hides behind the good runs. */
export interface Tile {
  readonly kind: 'bad' | 'cannot tell' | 'fine';
  /** The part of the runs that is of this kind, from 0 to 1. */
  readonly share: number;
  /** What stands on the tile. Nothing on a fine one, because "no warning" is no praise. */
  readonly mark: string;
  readonly words: string;
}

/** A place across the map: every column has one for each version. */
export interface Slot {
  readonly column: number;
  readonly version: number;
  /** In percent of the runs of this version, so that versions with more runs do not look worse. */
  readonly bad: number;
  readonly cannotTell: number;
}

export interface MapRow {
  readonly id: string;
  readonly question: string;
  /** One for every slot. A version that was never asked this question has none. */
  readonly tiles: readonly (Tile | undefined)[];
}

export interface VerdictMap {
  readonly slots: readonly Slot[];
  readonly rows: readonly MapRow[];
}

function tileOf(row: PageRow, column: number): Tile {
  const said = row.runs.map(({ cells }) => cells[column]!.verdict);
  const count = (verdict: string): number => said.filter((one) => one === verdict).length;
  const [bad, open] = [count('bad'), count('cannot tell')];
  const words = worst(row, column);
  if (bad > 0) return { kind: 'bad', share: bad / said.length, mark: bad === said.length ? '✕' : `${String(bad)}/${String(said.length)}`, words };
  if (open > 0) return { kind: 'cannot tell', share: open / said.length, mark: '?', words };
  return { kind: 'fine', share: 1, mark: '', words };
}

/** How much was objected to, correctness before everything else. */
const weight = ({ tiles }: MapRow, slots: readonly Slot[]): number =>
  tiles.reduce((sum, tile, at) => sum + (tile?.kind === 'bad' ? tile.share * (slots[at]!.column === 0 ? 1000 : 1) : 0), 0);

/** All questions of all versions, the ones with the most objections first. */
export function mapOf({ versions, columns }: PageData): VerdictMap {
  const slots = columns.flatMap((_, column) =>
    versions.map(({ counts, runs }, version): Slot => ({ column, version, bad: percent(counts[column]!.bad, runs), cannotTell: percent(counts[column]!['cannot tell'], runs) })));
  const known = versions.map(({ rows }) => new Map(rows.map((row) => [row.id, row])));
  const questions = new Map(versions.flatMap(({ rows }) => rows.map(({ id, question }) => [id, question])));
  const rows = [...questions].map(([id, question]): MapRow => ({
    id,
    question,
    tiles: slots.map(({ column, version }) => {
      const row = known[version]!.get(id);
      return row && tileOf(row, column);
    }),
  }));
  const heavy = new Map(rows.map((row) => [row, weight(row, slots)]));
  return { slots, rows: rows.sort((a, b) => heavy.get(b)! - heavy.get(a)!) };
}
