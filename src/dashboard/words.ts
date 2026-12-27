import type { Verdict } from '../strategy/index.js';
import type { PageData, PageRow, PageVersion } from './data.js';

type Said = { readonly verdict: Verdict; readonly word: string };

/** The column's own word with a sign, so that color is never needed. "No warning" gets no tick, because it does not mean that the answer is supported. */
export function signed({ verdict, word }: Said): string {
  const sign = word === 'no warning' ? '–' : word === 'warns' ? '!' : { 'good': '✓', 'bad': '✕', 'cannot tell': '?' }[verdict];
  return `${sign} ${word}`;
}

const worstFirst: readonly Verdict[] = ['bad', 'cannot tell', 'good'];

/** One case in one column: the worst thing said about any of its runs, and about how many of them. */
export function worst({ runs }: PageRow, at: number): string {
  const cells = runs.map((run) => run.cells[at]!);
  const first = worstFirst.map((verdict) => cells.find((cell) => cell.verdict === verdict)).find((cell) => cell !== undefined);
  if (first === undefined) return '';
  const same = cells.filter(({ word }) => word === first.word).length;
  return cells.length === 1 ? signed(first) : `${signed(first)}, ${String(same)} of ${String(cells.length)}`;
}

export interface Bar {
  readonly category: string;
  readonly group: 'bad' | 'cannot tell';
  /** In percent of the runs, so that versions with more runs do not look worse. */
  readonly count: number;
}

/** Whole numbers, but one objection in 300 runs is not 0 %, and 299 are not 100 %. */
const percent = (part: number, of: number): number => (part === 0 ? 0 : part === of ? 100 : Math.min(Math.max(Math.round((part / of) * 100), 1), 99));
const both = (category: string, { runs, counts }: PageVersion, at: number): readonly Bar[] =>
  (['bad', 'cannot tell'] as const).map((group) => ({ category, group, count: percent(counts[at]![group], runs) }));

/**
 * One column over all versions. With a single version there is nothing to set beside it, so all its columns are shown.
 * "Cannot tell" has a bar of its own: without it, a strategy that broke down everywhere would look like one without complaints.
 */
export const barsOf = ({ versions, columns }: PageData, at: number): readonly Bar[] =>
  versions.length === 1 ? columns.flatMap((name, i) => both(name, versions[0]!, i)) : versions.flatMap((version) => both(version.name, version, at));
