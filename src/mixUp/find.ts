import type { Refused, SavedRun } from '../recording/index.js';
import { oddOnes, type Apart, type Files, type RestsOn } from './odd.js';
import { setUpOf } from './setUp.js';
import type { MixUp, SameSetUp } from './types.js';
import { usuallySaid, usualOf, type Usual } from './usual.js';

/** The files of one version, as they were read. */
export interface Read {
  readonly runs: readonly SavedRun[];
  readonly refused: readonly Refused[];
}

function filesOf({ runs, refused }: Read): Files {
  const left = new Set(refused.map(({ at }) => at));
  const places = Array.from({ length: runs.length + refused.length }, (_, at) => at).filter((at) => !left.has(at));
  return { setUps: runs.map(setUpOf), ids: runs.map(({ id }) => id), places };
}

/** Finds the files of one version that describe another set-up than most of the others. */
export function mixUpsIn(read: Read, cases: readonly RestsOn[]): readonly MixUp[] {
  const files = filesOf(read);
  return oddOnes(files, usualOf(files.setUps), cases);
}

/** Does this run describe another set-up than most of the runs before it? Nothing when it does not. */
export function otherSetUp(before: readonly SavedRun[], run: SavedRun): Pick<MixUp, 'field' | 'here' | 'others' | 'also'> | undefined {
  const [odd] = oddOnes({ setUps: [setUpOf(run)], ids: [run.id], places: [0] }, usualOf(before.map(setUpOf)), []);
  return odd && { field: odd.field, here: odd.here, others: odd.others, also: odd.also };
}

/** Every field about which both versions say something. */
function bothSay(one: Usual, other: Usual): readonly Apart[] {
  const all = new Map([...one.fields, ...other.fields].map(({ part, path }) => [`${part} ${path}`, { part, path }]));
  return [...all.values()].flatMap((field) => {
    const [value, there] = [usuallySaid(one, field), usuallySaid(other, field)];
    return value === undefined || there === undefined ? [] : [{ ...field, value, other: there }];
  });
}

/** Finds such files in two versions at once, and tells when both versions describe one and the same set-up. */
export function mixUpsBetween(old: Read, now: Read, cases: { readonly before: readonly RestsOn[]; readonly after: readonly RestsOn[] }): { readonly before: readonly MixUp[]; readonly after: readonly MixUp[]; readonly sameSetUp?: SameSetUp } {
  const [were, are] = [filesOf(old), filesOf(now)];
  const [usual, usualNow] = [usualOf(were.setUps), usualOf(are.setUps)];
  const both = bothSay(usual, usualNow);
  const apart = both.filter(({ value, other }) => value !== other);
  return {
    before: oddOnes(were, usual, cases.before, apart),
    after: oddOnes(are, usualNow, cases.after, apart.map(({ value, other, ...field }) => ({ ...field, value: other, other: value }))),
    ...(both.length > 0 && apart.length === 0 && { sameSetUp: { varies: [...new Set([...usual.varies, ...usualNow.varies])] } }),
  };
}
