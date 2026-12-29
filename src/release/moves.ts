import { mayBeChance, type Count } from '../chance/index.js';
import type { Changes } from '../compare/index.js';
import { answersIn, columnIn, crashesIn, isOpen, toldIn, type Side } from './sides.js';

/** What a question is compared in. `told`: how many of its answers a column judged at all. */
export type Respect = { readonly in: 'answers' | 'crashes' } | { readonly in: 'column' | 'told'; readonly name: string };

/** One question in two versions, in one respect. */
export interface Moved {
  readonly id: string;
  readonly about: Respect;
  /** `unsure`: not worse by what was judged, but the old runs that nobody could judge may hide that it was better. */
  readonly way: 'worse' | 'unsure' | 'better' | 'same';
  /** Luck alone could explain it. Never without an old run. */
  readonly mayBeChance: boolean;
  readonly before: Count;
  readonly after: Count;
}

/** Runs that were judged. */
export const allOf = ({ right, wrong }: Count): number => right + wrong;
/** Below 0 when the new share is smaller. Without a division, so that no runs are no trouble. */
const rise = (before: Count, after: Count): number => after.right * allOf(before) - before.right * allOf(after);
const atBest = ({ right, wrong, unjudged }: Side): Count => ({ right: right + unjudged, wrong });

/** Did it get worse? `among` how many columns are looked at, because one of many looks worse by luck more easily. */
export function moveOf(id: string, about: Respect, old: Side, now: Side, among = 1): Moved {
  const found = { id, about, before: old, after: now };
  // Nobody knows how it was. So what is bad now is new, and no luck can explain it.
  if (allOf(old) === 0) return { ...found, way: now.wrong > 0 ? 'worse' : 'same', mayBeChance: false };
  const [change, best] = [rise(old, now), { before: atBest(old), after: atBest(now) }];
  if (change < 0) return { ...found, way: 'worse', mayBeChance: mayBeChance(old, now, among) };
  if (rise(best.before, best.after) < 0) return { id, about, ...best, way: 'unsure', mayBeChance: mayBeChance(best.before, best.after, among) };
  return { ...found, way: change > 0 ? 'better' : 'same', mayBeChance: change > 0 && mayBeChance(old, now, among) };
}

/** Every question in every respect that counts: answers first, then crashes, then the columns that were named. */
export function movesIn({ before, after }: Pick<Changes, 'before' | 'after'>, columns: readonly string[]): readonly Moved[] {
  const pairs = after.cases.map((now, at) => ({ id: now.id, old: before.cases[at]!, now }));
  const [open, known] = [pairs.filter(({ old, now }) => isOpen(old, now)), pairs.filter(({ old, now }) => !isOpen(old, now))];
  const moves = (about: Respect, sideOf: typeof answersIn, some = pairs, among = 1): readonly Moved[] => some.map(({ id, old, now }) => moveOf(id, about, sideOf(old), sideOf(now), among));
  return [
    ...moves({ in: 'answers' }, answersIn, known),
    ...moves({ in: 'crashes' }, crashesIn, open),
    ...columns.flatMap((name) => moves({ in: 'column', name }, columnIn(name), pairs, columns.length)),
    ...columns.flatMap((name) => moves({ in: 'told', name }, toldIn(name), pairs, columns.length)),
  ];
}
