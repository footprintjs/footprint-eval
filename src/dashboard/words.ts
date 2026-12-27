import type { Verdict } from '../strategy/index.js';
import type { PageRow } from './data.js';

type Said = { readonly verdict: Verdict; readonly word: string };

/** The column's own word with a sign, so that color is never needed. "No warning" gets no tick, because it does not mean that the answer is supported. */
export function signed({ verdict, word }: Said): string {
  const sign = word === 'no warning' ? '–' : word === 'warns' ? '!' : { 'good': '✓', 'bad': '✕', 'cannot tell': '?' }[verdict];
  return `${sign} ${word}`;
}

/** The verdicts, the one that needs a look first. */
export const worstFirst: readonly Verdict[] = ['bad', 'cannot tell', 'good'];

/** One case in one column: the worst thing said about any of its runs, and about how many. Runs that cannot be told are named, never counted as if they were fine. */
export function worst({ runs }: PageRow, at: number): string {
  const cells = runs.map((run) => run.cells[at]!);
  const first = worstFirst.map((verdict) => cells.find((cell) => cell.verdict === verdict)).find((cell) => cell !== undefined);
  if (first === undefined) return '';
  if (cells.length === 1) return signed(first);
  const same = cells.filter(({ word }) => word === first.word).length;
  const open = first.verdict === 'bad' ? cells.filter(({ verdict }) => verdict === 'cannot tell') : [];
  return `${signed(first)}, ${String(same)} of ${String(cells.length - open.length)}${open.length > 0 ? ` and ${String(open.length)} ${open[0]!.word}` : ''}`;
}

/** Whole numbers, but one objection in 300 runs is not 0 %, and 299 are not 100 %. */
export const percent = (part: number, of: number): number => (part === 0 ? 0 : part === of ? 100 : Math.min(Math.max(Math.round((part / of) * 100), 1), 99));
