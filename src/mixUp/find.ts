import type { Refused, SavedRun } from '../recording/index.js';
import { goesWithTheQuestion, pairsOf, rowsOf, turned, type Files, type Pair } from './fields.js';
import { oddOnes, type RestsOn } from './odd.js';
import { sameSetUpIn } from './same.js';
import { setUpOf } from './setUp.js';
import { straysIn } from './strays.js';
import type { MixUp, SameSetUp } from './types.js';

/** The files of one version, as they were read. */
export interface Read {
  readonly runs: readonly SavedRun[];
  readonly refused: readonly Refused[];
}

/** What a run was asked, with everything that was asked before it in the same conversation. */
export const askedIn = ({ question, before = [] }: SavedRun): string => JSON.stringify([question, ...before.map((one) => one?.question ?? null)]);

/** Reads out of every run how its agent was built, and finds its place in the list that was handed in. */
export function filesOf({ runs, refused }: Read): Files {
  const left = new Set(refused.map(({ at }) => at));
  const places = Array.from({ length: runs.length + refused.length }, (_, at) => at).filter((at) => !left.has(at));
  return { setUps: runs.map(setUpOf), questions: runs.map(askedIn), ids: runs.map(({ id }) => id), places };
}

/** Finds the files of one version that describe another set-up than most of the others. */
export function mixUpsIn(read: Read, cases: readonly RestsOn[]): readonly MixUp[] {
  const files = filesOf(read);
  return oddOnes(files, rowsOf(files), cases);
}

/** Finds such files in two versions at once, and tells when both versions describe one and the same set-up. What fits the question, and is the same in both versions, is no difference. */
export function mixUpsBetween(old: Read, now: Read, cases: { readonly before: readonly RestsOn[]; readonly after: readonly RestsOn[] }): { readonly before: readonly MixUp[]; readonly after: readonly MixUp[]; readonly sameSetUp?: SameSetUp } {
  const [were, are] = [filesOf(old), filesOf(now)];
  const all = pairsOf(were, are);
  const pairs = all.filter((pair) => !goesWithTheQuestion(pair, { mine: were.questions, theirs: are.questions }));
  const side = (files: Files, some: readonly Pair[], mine: readonly RestsOn[]) => oddOnes(files, some.map(({ mine: said, part, path }) => ({ part, path, said })), mine, straysIn(some, files.setUps.length));
  const sameSetUp = sameSetUpIn(pairs, all.length - pairs.length, [were, are]);
  return { before: side(were, pairs, cases.before), after: side(are, pairs.map(turned), cases.after), ...(sameSetUp && { sameSetUp }) };
}
