import type { Refused, SavedRun } from '../recording/index.js';
import { rowsOf, type Files } from './fields.js';
import { oddOnes, type RestsOn } from './odd.js';
import { pairsOf, placesIn, type Pair } from './pairs.js';
import { sameOnlyFor, sameSetUpIn } from './same.js';
import { setUpOf } from './setUp.js';
import type { Strays } from './strays.js';
import type { MixUp, SameSetUp } from './types.js';
import { looksAt } from './wrongPlace.js';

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

/** For which cases both versions describe the same, when for others they do not. Nothing when a file was found in the wrong version, because then that is what it comes from. */
function sameInPart(pairs: readonly Pair[], [were, are]: readonly [Files, Files], cases: readonly RestsOn[]): SameSetUp | undefined {
  const asked = placesIn(are);
  const runs = new Set(sameOnlyFor(pairs, were, are).flatMap((question) => asked.get(question)!.map((at) => are.ids[at])));
  const onlyFor = cases.filter((one) => one.runs.some(({ runId }) => runs.has(runId))).map(({ id }) => id);
  return onlyFor.length === 0 ? undefined : { notCompared: [], onlyFor };
}

/** Finds such files in two versions at once, and tells when both versions describe one and the same set-up. What fits the question, and is the same in both versions, is no difference. */
export function mixUpsBetween(old: Read, now: Read, cases: { readonly before: readonly RestsOn[]; readonly after: readonly RestsOn[] }): { readonly before: readonly MixUp[]; readonly after: readonly MixUp[]; readonly sameSetUp?: SameSetUp } {
  const [were, are] = [filesOf(old), filesOf(now)];
  const both = pairsOf(were, are);
  const { pairs, settled } = both;
  const split = new Set(pairs.flatMap(({ path, question }) => (question === undefined ? [] : [path])));
  const side = (files: Files, strays: Strays, mine: readonly RestsOn[]): readonly MixUp[] => {
    // When no question was asked twice, a file has no other beside it. Then it is compared with all.
    const askedTwice = placesIn(files).size < files.questions.length;
    return oddOnes(files, rowsOf(files), mine, { strays, byQuestion: (row) => settled.has(row.path) || (askedTwice && split.has(row.path)) });
  };
  const looks = looksAt(were, are, both).map((look) => ({ before: side(were, look.before, cases.before), after: side(are, look.after, cases.after) }));
  const mixed = looks.find(({ before, after }) => [...before, ...after].some(({ otherVersion }) => otherVersion !== undefined));
  const { before, after } = mixed ?? looks[0]!;
  const sameSetUp = sameSetUpIn(pairs, [were, are]) ?? (mixed ? undefined : sameInPart(pairs, [were, are], cases.after));
  return { before, after, ...(sameSetUp && { sameSetUp }) };
}
