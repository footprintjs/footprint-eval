import type { Verdicts } from '../judge/index.js';
import { countOf, leftOut } from '../report/index.js';
import { comparisonIn, newest, type Asked, type Findings } from './findings.js';
import { movesIn } from './moves.js';
import { isOpen, toldIn } from './sides.js';

const idsOf = ({ cases }: Verdicts, at: number): readonly string[] => cases[at]!.runs.flatMap(({ runId }) => runId ?? []);
const questions = (some: readonly string[], what: (one: boolean) => string): readonly string[] => (some.length === 0 ? [] : [`${countOf(some.length, 'question')} ${what(some.length === 1)}: ${some.join(', ')}.`]);
const unmatched = ({ unmatched: some }: Verdicts, whose: string): readonly string[] => leftOut({ refused: [], unmatched: some }, whose);

/** What does not stop a release, and should not stay unsaid either. */
export function notesOn(found: Findings, { columns }: Required<Asked>): readonly string[] {
  const [now, both] = [newest(found), comparisonIn(found)];
  const open = columns.length > 0 ? [] : now.cases.filter((one) => isOpen(one)).map(({ id }) => id);
  const unknown = questions(open, (one) => `${one ? 'has' : 'have'} no known answer, so nobody looked at what was answered`);
  if (both === undefined) return [...unknown, ...unmatched(now, '')];

  const { before } = both;
  const stillWrong = movesIn(both, []).filter(({ way, after }) => (way === 'same' || way === 'better') && after.wrong > 0).map(({ id }) => id);
  const fewer = now.cases.filter((_, at) => idsOf(now, at).length < idsOf(before, at).length).map(({ id }) => id);
  const twice = now.cases.flatMap((_, at) => idsOf(now, at).filter((id) => idsOf(before, at).includes(id)));
  // A column with nothing to say about a question before and after does not stop it when the right answer is known.
  const quiet = (name: string): readonly string[] => now.cases.filter((one, at) => !isOpen(before.cases[at]!, one) && toldIn(name)(one).wrong > 0 && [before.cases[at]!, one].every((side) => toldIn(name)(side).right === 0)).map(({ id }) => id);
  return [
    ...questions(stillWrong, (one) => `${one ? 'goes' : 'go'} wrong at least once, and ${one ? 'was' : 'were'} no better before`),
    ...unknown,
    ...columns.flatMap((name) => questions(quiet(name), (one) => `${one ? 'was' : 'were'} never judged by ${name}`)),
    ...questions(fewer, (one) => `${one ? 'has' : 'have'} fewer runs than before`),
    ...(twice.length > 0 ? [`${countOf(twice.length, 'run')} stood in both versions, and a run is never worse than itself.`] : []),
    ...unmatched(before, 'old'),
    ...unmatched(now, 'new'),
  ];
}
