import type { Verdicts } from '../judge/index.js';
import type { WithMixUps } from '../mixUp/index.js';
import { countOf, leftOut, mixUpLines, sameSetUpLines } from '../report/index.js';
import { comparisonIn, newest, type Asked, type Findings } from './findings.js';
import { movesIn } from './moves.js';
import { areOther } from './objections.js';
import { isOpen, isSettled, toldIn } from './sides.js';

const idsOf = ({ cases }: Verdicts, at: number): readonly string[] => cases[at]!.runs.flatMap(({ runId }) => runId ?? []);
const questions = (some: readonly string[], what: (one: boolean) => string): readonly string[] => (some.length === 0 ? [] : [`${countOf(some.length, 'question')} ${what(some.length === 1)}: ${some.join(', ')}.`]);
const unmatched = ({ unmatched: some }: Verdicts, whose: string): readonly string[] => leftOut({ refused: [], unmatched: some }, whose);

/** Some agents are rightly built anew for every question, so another set-up alone is no reason against it. */
const otherwiseBuilt = ({ mixUps = [] }: WithMixUps, whose: string): readonly string[] => mixUpLines(mixUps.filter((one) => !areOther(one)), whose);

/** What does not stop a release, and should not stay unsaid either. */
export function notesOn(found: Findings, { columns }: Required<Asked>): readonly string[] {
  const [now, both] = [newest(found), comparisonIn(found)];
  const open = columns.length > 0 ? [] : now.cases.filter((one) => isOpen(one)).map(({ id }) => id);
  const unknown = questions(open, (one) => `${one ? 'has' : 'have'} no known answer, and you named no column, so the words of ${one ? 'its' : 'their'} answers did not count`);
  if (both === undefined) return [...otherwiseBuilt(now, ''), ...unknown, ...unmatched(now, '')];

  const { before } = both;
  const still = movesIn(both, columns).filter(({ way, after }) => (way === 'same' || way === 'better') && after.wrong > 0);
  // With a run that nobody could judge, it is not known whether it was better before. That is said as a reason against it.
  const stillWrong = still.filter(({ id, about }) => (about.in === 'answers' || about.in === 'crashes') && now.cases.find((one) => one.id === id)!.runs.every(isSettled)).map(({ id }) => id);
  const stillAgainst = (name: string): readonly string[] => still.filter(({ about }) => about.in === 'column' && about.name === name).map(({ id }) => id);
  const fewer = now.cases.filter((_, at) => idsOf(now, at).length < idsOf(before, at).length).map(({ id }) => id);
  const first = now.cases.filter((_, at) => idsOf(before, at).length === 0).map(({ id }) => id);
  // A run can belong to two cases, and is still one run.
  const twice = new Set(now.cases.flatMap((_, at) => idsOf(now, at).filter((id) => idsOf(before, at).includes(id))));
  // A column with nothing to say about a question before and after does not stop it when the right answer is known.
  const quiet = (name: string): readonly string[] => now.cases.filter((one, at) => !isOpen(before.cases[at]!, one) && [before.cases[at]!, one].map(toldIn(name)).every(({ right, wrong }) => right === 0 && wrong > 0)).map(({ id }) => id);
  return [
    ...otherwiseBuilt(before, 'old'),
    ...otherwiseBuilt(now, 'new'),
    ...sameSetUpLines(both.sameSetUp),
    ...questions(stillWrong, (one) => `${one ? 'goes' : 'go'} wrong at least once, and ${one ? 'was' : 'were'} no better before`),
    ...columns.flatMap((name) => questions(stillAgainst(name), (one) => `still ${one ? 'has' : 'have'} an answer that ${name} objects to`)),
    ...unknown,
    ...columns.flatMap((name) => questions(quiet(name), (one) => `${one ? 'has' : 'have'} no answer about which ${name} said anything, before or now`)),
    ...questions(first, (one) => `${one ? 'has' : 'have'} no old run, so nothing could be compared there`),
    ...questions(fewer, (one) => `${one ? 'has' : 'have'} fewer runs than before`),
    ...(twice.size > 0 ? [`${countOf(twice.size, 'run')} of the new version ${twice.size === 1 ? 'has' : 'have'} the same id as an old one. A run that is compared with itself shows nothing.`] : []),
    ...unmatched(before, 'old'),
    ...unmatched(now, 'new'),
  ];
}
