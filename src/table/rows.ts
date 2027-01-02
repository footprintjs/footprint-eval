import { mayBeChance } from '../chance/index.js';
import { tallyOf, whatChanged } from '../change/index.js';
import type { CaseResult } from '../judge/index.js';
import type { TableCell, TableRow } from './types.js';

/** What one version made of every question. */
export interface JudgedVersion {
  readonly name: string;
  readonly cases: readonly CaseResult[];
}

function cellOf(version: string, now: CaseResult, before: CaseResult | undefined, among: number): TableCell {
  const cell = { version, result: now.result, runs: tallyOf(now) };
  if (before === undefined) return cell;
  const change = whatChanged(before, now);
  return { ...cell, change, ...((change === 'broke' || change === 'fixed') && { mayBeChance: mayBeChance(tallyOf(before), cell.runs, among) }) };
}

/** One row for every question. Each version is compared with the one named `against`, and all comparisons share the one time in 20. */
export function rowsOf(versions: readonly JudgedVersion[], against: string, among: number): readonly TableRow[] {
  const first = versions.find(({ name }) => name === against)!;
  return first.cases.map((before, at) => ({
    id: before.id,
    question: before.question,
    cells: versions.map(({ name, cases }) => cellOf(name, cases[at]!, name === against ? undefined : before, among)),
  }));
}
