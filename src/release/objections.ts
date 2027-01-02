import type { CaseResult, Verdicts } from '../judge/index.js';
import type { MixUp, WithMixUps } from '../mixUp/index.js';
import { countOf, mixUpLine } from '../report/index.js';
import { comparisonIn, newest, type Asked, type Findings } from './findings.js';
import { allOf, movesIn, type Moved, type Respect } from './moves.js';
import { answersIn, columnIn, isOpen, isSettled, toldIn } from './sides.js';

/** What can speak against a release. */
export type Objection = 'nothing-judged' | 'mixed-up' | 'broke' | 'crashes' | 'wrong' | 'not-judged' | 'old-not-judged' | 'not-read' | 'column-objects' | 'column-silent';

/** For every objection the things it is about, such as the names of the questions. An empty list is no objection. */
export type Objections = Readonly<Record<Objection, readonly string[]>>;

const idOf = ({ id }: { readonly id: string }): string => id;
const named = ({ id, mayBeChance }: Pick<Moved, 'id' | 'mayBeChance'>): string => (mayBeChance ? `${id} (may be chance)` : id);

/** A second copy of a run takes nothing away. */
const notRead = ({ refused }: Verdicts, whose: string): readonly string[] => refused.filter(({ why }) => why !== 'the same run was given twice').map(({ at, why }) => `file ${String(at + 1)}${whose}: ${why}`);

/** Does this version hold files of both? Then it is not this version alone that was judged. */
export const areOther = ({ otherVersion }: MixUp): boolean => otherVersion !== undefined;
const mixedUp = ({ mixUps = [] }: WithMixUps, whose: string): readonly string[] => mixUps.filter(areOther).map((one) => mixUpLine(one, whose));

/** Questions with an answer that nobody could judge. An unknown answer alone is no objection. A run that broke off is, also beside a wrong one. */
const notJudged = (cases: readonly CaseResult[]): readonly string[] =>
  cases.flatMap(({ id, runs }) => runs.filter((run) => !isSettled(run)).slice(0, 1).map(({ because, why }) => `${id}: ${because === 'answer-unknown' ? 'the agent was stopped before it was done' : why}`));

/** Every question that may have been better before, once, with the columns in which that is so. `also in`: its answers or crashes may have been better too. */
const unsureIn = (moves: readonly Moved[]): readonly string[] => {
  const unsure = moves.filter(({ way }) => way === 'unsure');
  return [...new Set(unsure.map(idOf))].map((id) => {
    const mine = unsure.filter((one) => one.id === id);
    const columns = [...new Set(mine.flatMap(({ about }) => ('name' in about ? [about.name] : [])))];
    return `${named({ id, mayBeChance: mine.every(({ mayBeChance }) => mayBeChance) })}${columns.length < 1 ? '' : `${mine.some(({ about }) => !('name' in about)) ? ', also' : ''} in ${columns.join(' and ')}`}`;
  });
};

/** Goes through everything that was found, and sorts out what speaks against it. Luck excuses nothing: it only stands beside the name. */
export function objectionsTo(found: Findings, { columns }: Required<Asked>): Objections {
  const [now, both] = [newest(found), comparisonIn(found)];
  const { cases } = now;
  const counts = (both === undefined ? [] : movesIn(both, columns)).filter(({ way }) => way === 'worse' || way === 'unsure');
  const inThe = (respect: Respect['in'], name?: string): readonly Moved[] => counts.filter(({ about }) => about.in === respect && (about as { name?: string }).name === name);
  const isWorse = ({ way }: Moved): boolean => way === 'worse';

  const against = (name: string): readonly string[] => (both === undefined ? cases.filter((one) => columnIn(name)(one).wrong > 0).map(idOf) : inThe('column', name).filter(isWorse).map(named));
  /** Questions with answers about which a column had to say something, and did not. */
  const silentIn = (name: string): readonly string[] => {
    if (both === undefined) return cases.filter((one) => toldIn(name)(one).wrong > 0).map(idOf);
    const less = new Map(inThe('told', name).filter(isWorse).map((one) => [one.id, named(one)]));
    return cases.flatMap((one, at) => {
      const [old, { right, wrong }] = [both.before.cases[at]!, toldIn(name)(one)];
      // Not one answer was judged. That is fine only when the right answer is known and the column never had anything to say here.
      if (right === 0 && wrong > 0 && (isOpen(old, one) || toldIn(name)(old).right > 0)) return [less.get(one.id) ?? one.id];
      return less.has(one.id) ? [less.get(one.id)!] : [];
    });
  };
  /** Of how many answers a column said something. The column's own count will not do: honesty also warns about a run that crashed, and that is no answer. */
  const toldBy = (name: string): number => cases.reduce((sum, one) => sum + toldIn(name)(one).right, 0);
  const asked = now.columns.filter(({ name }) => columns.includes(name)).map(({ name, failed }) => ({ name, failed, told: toldBy(name), against: against(name), silent: silentIn(name) }));
  // Without an old run that was judged, a question cannot have broken. It is just wrong.
  const [broke, wrong] = [true, false].map((wasJudged) => inThe('answers').filter((one) => isWorse(one) && allOf(one.before) > 0 === wasJudged));

  return {
    // A crash says nothing about what the agent knows, so crashes alone are not enough.
    'nothing-judged': cases.every(({ runs }) => runs.every(({ because }) => because !== 'earned' && because !== 'does-not-fit')) && asked.every(({ told }) => told === 0) ? ['nothing'] : [],
    'mixed-up': both === undefined ? [] : [...mixedUp(both.before, 'old'), ...mixedUp(both.after, 'new')],
    'broke': broke!.map(named),
    'crashes': inThe('crashes').filter(isWorse).map(named),
    // What was wrong before and still is does not stop a new version. What could not be judged before does, because nobody knew.
    'wrong': both === undefined ? cases.filter((one) => answersIn(one).wrong > 0).map(idOf) : wrong!.map(idOf),
    'not-judged': notJudged(cases),
    'old-not-judged': unsureIn(counts),
    'not-read': [...notRead(now, ''), ...(both === undefined ? [] : notRead(both.before, ' of the old version'))],
    'column-objects': asked.filter((one) => one.against.length > 0).map((one) => `${one.name} ${both === undefined ? 'objects to' : 'got worse in'} ${countOf(one.against.length, 'question')}: ${one.against.join(', ')}`),
    'column-silent': asked.flatMap(({ name, told, failed, silent }) => (failed > 0 ? [`${name} broke down in ${countOf(failed, 'run')}`] : told === 0 ? [`${name} said nothing about any answer`] : silent.length > 0 ? [`${name} did not judge every answer to ${countOf(silent.length, 'question')}: ${silent.join(', ')}`] : [])),
  };
}
