import { countOf, leftOut } from '../report/index.js';
import { comparisonIn, newest, type Asked, type Findings } from './findings.js';
import type { Moved } from './moves.js';
import { isOpen } from './sides.js';

/** What does not stop a release, and should not stay unsaid either. */
export function notesOn(found: Findings, { columns }: Pick<Required<Asked>, 'columns'>, letThrough: readonly Moved[]): readonly string[] {
  const [now, both] = [newest(found), comparisonIn(found)];
  const questions = (some: readonly string[], what: (one: boolean) => string): readonly string[] => (some.length === 0 ? [] : [`${countOf(some.length, 'question')} ${what(some.length === 1)}: ${some.join(', ')}.`]);
  const runsOf = (at: number, { cases }: typeof now): number => cases[at]!.runs.filter(({ runId }) => runId !== undefined).length;
  const fewer = both === undefined ? [] : now.cases.filter((_, at) => runsOf(at, now) < runsOf(at, both.before)).map(({ id }) => id);
  const open = columns.length > 0 ? [] : now.cases.filter((one) => isOpen(one)).map(({ id }) => id);
  const unmatched = ({ unmatched: some }: typeof now, whose: string): readonly string[] => leftOut({ refused: [], unmatched: some }, whose);
  return [
    ...questions([...new Set(letThrough.map(({ id }) => id))], () => 'got worse in something, and luck alone could explain it'),
    ...questions(open, (one) => `${one ? 'has' : 'have'} no known answer, so only a crash there could stop it`),
    ...questions(fewer, (one) => `${one ? 'has' : 'have'} fewer runs than before`),
    ...(both === undefined ? unmatched(now, '') : [...unmatched(both.before, 'old'), ...unmatched(now, 'new')]),
  ];
}
