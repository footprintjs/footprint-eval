import { clearShift, wayOf, type Numbered } from '../chance/index.js';
import type { CaseResult } from '../judge/index.js';
import type { NumberKind, Strategy } from '../strategy/index.js';
import { byQuestion, counting, usualOf, type Question } from './byQuestion.js';

/** The number of one strategy in both versions. It says nothing about what is right. */
export interface OwnNumberChange extends NumberKind {
  readonly name: string;
  /** As in `OwnNumber`, but only for questions of which both versions have the number. */
  readonly before?: number;
  readonly after?: number;
  readonly change: 'more' | 'less' | 'same' | 'not known';
  /** Questions that are not in these numbers, because a version has the number in none of its runs. Absent when there are none. */
  readonly leftOut?: number;
  /** For `more` and `less`: in how many of all questions it went this way, by where their new runs lie among all their runs. */
  readonly questions?: { readonly thisWay: number; readonly of: number };
  /** For `more` and `less`: luck alone makes such a difference more than once in 20 times, shared out among all numbers that are compared. Or it would do so if every run without the number had gone against it. Or more questions went the other way. */
  readonly mayBeChance?: boolean;
}

interface Asked {
  readonly before: Question;
  readonly after: Question;
}

/** Two averages of the same numbers can differ in their last digit. */
const isSame = (a: number, b: number): boolean => Math.abs(a - b) <= 1e-9 * Math.max(Math.abs(a), Math.abs(b));
const wayFrom = (before: number, after: number): 'more' | 'less' | 'same' => (isSame(before, after) ? 'same' : after > before ? 'more' : 'less');

/** In how many questions it went this way. */
const countWay = (questions: readonly Numbered[], way: 'more' | 'less'): number => questions.filter((one) => wayOf(one) === way).length;

/** The way that luck would rarely go. Not when more questions went the other way: one whose numbers lie near zero counts a lot, and must not speak for all of them. */
function clearWay(questions: readonly Numbered[], among: number): 'more' | 'less' | undefined {
  const way = clearShift(questions, among);
  return way === undefined || countWay(questions, way) < countWay(questions, way === 'more' ? 'less' : 'more') ? undefined : way;
}

/** The same question, if every run without the number had gone against this way. */
function against({ before, after }: Asked, way: 'more' | 'less') {
  const far = way === 'more' ? Number.MAX_VALUE : -Number.MAX_VALUE;
  const filled = ({ values, missing }: Question, value: number): readonly number[] => [...values, ...Array.from({ length: missing }, () => value)];
  return { before: filled(before, far), after: filled(after, -far) };
}

function changeOf(kind: NumberKind & { readonly name: string }, before: readonly CaseResult[], after: readonly CaseResult[], among: number): OwnNumberChange {
  const [first, now] = [byQuestion(before, kind.name), byQuestion(after, kind.name)];
  const asked = [...first].flatMap(([question, old]): readonly Asked[] => (now.has(question) ? [{ before: old, after: now.get(question)! }] : []));
  const told = asked.map((one) => ({ before: one.before.values, after: one.after.values })).filter((one) => one.before.length > 0 && one.after.length > 0);
  if (told.length === 0) return { ...kind, change: 'not known' };
  const all = new Set([...first.keys(), ...now.keys()]).size;
  const [old, late] = [usualOf(told.map((one) => one.before)), usualOf(told.map((one) => one.after))];
  // Clear is what the questions say, each compared with itself. Without that, only the averages can say which is higher.
  const clear = clearWay(told, among);
  const change = clear ?? wayFrom(old, late);
  const shown = { ...kind, before: old, after: late, change, ...(all > told.length && { leftOut: all - told.length }) };
  if (change === 'same') return shown;
  // A question of which neither version has the number says nothing, not even against it.
  const open = asked.filter((one) => one.before.values.length + one.after.values.length > 0);
  const holds = clear !== undefined && clearWay(open.map((one) => against(one, clear)), among) === clear;
  return { ...shown, questions: { thisWay: countWay(told, change), of: all }, mayBeChance: !holds };
}

/** What the new version has more or less of, for every strategy that counts something. `beside`: how many other numbers are compared at the same time. */
export function ownChanges(before: readonly CaseResult[], after: readonly CaseResult[], strategies: readonly Strategy[], beside = 0): readonly OwnNumberChange[] {
  const kinds = counting(strategies, before, after);
  return kinds.map((kind) => changeOf(kind, before, after, kinds.length + beside));
}
