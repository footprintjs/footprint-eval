import { mayBeChance } from '../chance/index.js';
import type { CaseResult } from '../judge/index.js';
import { countOf } from '../report/index.js';
import { comparisonIn, newest, type Asked, type Findings } from './findings.js';
import { gotWorse, type Moved } from './gotWorse.js';

/** What can speak against a release. */
export type Objection = 'nothing-judged' | 'broke' | 'crashes' | 'wrong' | 'not-judged' | 'not-read' | 'column-objects' | 'column-silent';

/** For every objection the things it is about, such as the names of the questions. An empty list is no objection. */
export type Objections = Readonly<Record<Objection, readonly string[]>>;

/** The questions that one column speaks against: every bad run, or after a comparison those that got worse. */
function objectsTo(found: Findings, name: string, ignoreChance: boolean): readonly string[] {
  const both = comparisonIn(found);
  if (both === undefined) return newest(found).cases.filter(({ runs }) => runs.some(({ cells }) => cells.some(({ column, verdict }) => column === name && verdict === 'bad'))).map(({ id }) => id);
  return gotWorse(both.cases.flatMap(({ id, columns }): Moved[] => columns.filter(({ column }) => column === name).map(({ change, after, mayBeChance = false }) => ({
    id, mayBeChance, way: change === 'cannot tell' ? (after.bad > 0 ? 'worse' : 'neither') : change === 'same' ? 'neither' : change,
  }))), ignoreChance);
}

const has = ({ runs }: CaseResult, reason: CaseResult['runs'][number]['because']): number => runs.filter(({ because }) => because === reason).length;

/** Questions whose right answer nobody knows cannot break. They can crash more often than before, and nothing else would notice that. */
function crashesMore(found: Findings, ignoreChance: boolean): readonly string[] {
  const both = comparisonIn(found);
  return gotWorse((both?.after.cases ?? []).flatMap((after, at): Moved[] => {
    const before = both!.before.cases[at]!;
    if (has(before, 'answer-unknown') + has(after, 'answer-unknown') === 0) return [];
    const [old, now] = [before, after].map((one) => ({ right: has(one, 'answer-unknown'), wrong: has(one, 'failed') })) as [{ right: number; wrong: number }, { right: number; wrong: number }];
    // Shares, without dividing by 0. Without old runs, every crash is a new one.
    const more = now.wrong * (old.right + old.wrong || 1) - old.wrong * (now.right + now.wrong);
    return [{ id: after.id, way: more > 0 ? 'worse' : more < 0 ? 'better' : 'neither', mayBeChance: old.right + old.wrong > 0 && mayBeChance(old, now) }];
  }), ignoreChance);
}

/** Goes through everything that was found, and sorts out what speaks against it. */
export function objectionsTo(found: Findings, { columns, ignoreChance }: Required<Asked>): Objections {
  const [now, both] = [newest(found), comparisonIn(found)];
  const asked = now.columns.filter(({ name }) => columns.includes(name)).map((one) => ({ ...one, told: one.counts.good + one.counts.bad, against: objectsTo(found, one.name, ignoreChance) }));
  return {
    // A crash says nothing about what the agent knows, so crashes alone are not enough.
    'nothing-judged': now.cases.every((one) => has(one, 'earned') + has(one, 'does-not-fit') === 0) && asked.every(({ told }) => told === 0) ? ['nothing'] : [],
    'broke': gotWorse((both?.cases ?? []).map(({ id, change, mayBeChance = false }) => ({ id, mayBeChance, way: change === 'broke' ? 'worse' : change === 'fixed' ? 'better' : 'neither' })), ignoreChance),
    'crashes': crashesMore(found, ignoreChance),
    // What was wrong before and still is does not stop a new version. What could not be judged before does, because nobody knew.
    'wrong': (both === undefined ? now.cases.filter(({ result }) => result === 'wrong') : both.cases.filter((one, at) => one.change === 'cannot tell' && one.after === 'wrong' && has(now.cases[at]!, 'answer-unknown') + has(both.before.cases[at]!, 'answer-unknown') === 0)).map(({ id }) => id),
    // Where nobody knows the answer yet, that alone is no objection. A run that broke off is, also beside a wrong one.
    'not-judged': now.cases.flatMap(({ id, runs }) => runs.filter(({ result, because }) => result !== 'right' && result !== 'wrong' && because !== 'answer-unknown').slice(0, 1).map(({ why }) => `${id}: ${why}`)),
    // A second copy of a run takes nothing away.
    'not-read': now.refused.filter(({ why }) => why !== 'the same run was given twice').map(({ at, why }) => `file ${String(at + 1)}: ${why}`),
    'column-objects': asked.filter(({ against }) => against.length > 0).map(({ name, against }) => `${name} ${both === undefined ? 'objects to' : 'got worse in'} ${countOf(against.length, 'question')}: ${against.join(', ')}`),
    'column-silent': asked.flatMap(({ name, told, failed }) => (failed > 0 ? [`${name} broke down in ${countOf(failed, 'run')}`] : told === 0 ? [`${name} said nothing about any answer`] : [])),
  };
}

const listed = (what: string) => (about: readonly string[]): string => `${countOf(about.length, 'question')} ${what}: ${about.join(', ')}`;

/** Every objection as a sentence. */
export const sentences: Readonly<Record<Objection, (about: readonly string[]) => string>> = {
  'nothing-judged': () => 'nothing was judged, so nothing speaks for it either',
  'broke': listed('broke'),
  'crashes': listed('crashed more often than before'),
  'wrong': listed('got a wrong answer, or an error instead of one'),
  'not-judged': (about) => `${countOf(about.length, 'question')} could not be judged in every run: ${about.join('; ')}`,
  'not-read': (about) => `${countOf(about.length, 'file')} could not be read: ${about.join('; ')}`,
  'column-objects': (about) => about.join('; '),
  'column-silent': (about) => about.join('; '),
};
