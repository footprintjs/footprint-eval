import type { CaseChange, Changes, Tally } from '../compare/index.js';
import type { Difference } from '../difference/index.js';
import type { SameSetUp, WithMixUps } from '../mixUp/index.js';
import type { NumberChange, WithNumbers } from '../numbers/index.js';
import type { OwnNumberChange, WithOwnNumbers } from '../ownNumbers/index.js';
import { columnLines, shifts } from './columns.js';
import { leftOut } from './leftOut.js';
import { countOf, linesOf } from './lines.js';
import { mixUpLines, restsOn, sameSetUpLines } from './mixUps.js';
import { numberLines, shiftLines } from './numbers.js';
import { ownShiftLines } from './ownNumbers.js';

const some = (places: readonly string[]): string => [...places.slice(0, 5), ...(places.length > 5 ? [`and ${String(places.length - 5)} more`] : [])].join(', ');

const tallied = ({ right, wrong, notTested }: Tally, when: string): string => `${String(right)} of ${String(right + wrong)} ${when}${notTested > 0 ? ` and ${String(notTested)} not tested` : ''}`;
const isEmpty = ({ right, wrong, notTested }: Tally): boolean => right + wrong + notTested === 0;

/** Always how many runs were right: "broke" after one run is another thing than "broke" after ten. */
function results({ before, after, runs, mayBeChance }: CaseChange): string {
  const old = isEmpty(runs.before) ? `${before} before` : tallied(runs.before, 'right before');
  const now = isEmpty(runs.after) ? `${after} now` : tallied(runs.after, 'now');
  return `(${old}, ${now}${mayBeChance ? ', may be chance' : ''})`;
}

function firstDifference(difference: Difference): string {
  const { step, of, event, field, before, after, varying, afterTheModel } = difference;
  const hides = varying.length > 0;
  return [
    `first difference at step ${String(step)} of ${String(of)}, ${event}${field === undefined ? '' : ` ${field}`}: ${before} -> ${after}`,
    ...(afterTheModel ? [`That is the answer or follows from it${hides ? ', not where the change started' : ''}`] : []),
    ...(hides ? [`Before it, look at what differs between the old runs too: ${some(varying)}`] : afterTheModel ? ['Nothing before it differs in the compared steps'] : []),
  ].join('. ');
}

function place({ change, difference }: CaseChange): string {
  if (difference.found === 'unknown') return `where it started is unknown: ${difference.why}`;
  if (difference.found === 'yes') return firstDifference(difference);
  if (difference.varying.length === 0) return 'nothing new in the compared steps';
  // Never "nothing new" here: the real change can hide in a place that varies anyway.
  return change === 'still right' ? 'it differs only where the old runs differ too' : `it differs only where the old runs differ too, so look there: ${some(difference.varying)}`;
}

/** A comparison, with the files that seem to be in the wrong version, and with what both versions took when you asked for it. */
export type NumberedChanges = Changes & {
  readonly before: WithNumbers & WithOwnNumbers & WithMixUps;
  readonly after: WithNumbers & WithOwnNumbers & WithMixUps;
  readonly numbers?: readonly NumberChange[];
  /** The numbers that your strategies give back. Absent when none does. */
  readonly ownNumbers?: readonly OwnNumberChange[];
  /** Both versions describe one and the same set-up. Absent when they differ, or when nobody knows. */
  readonly sameSetUp?: SameSetUp;
};

/** A comparison as plain text, broken cases first. */
export function changesText({ before: old, after: now, cases, counts, sharedPlaces, numbers, ownNumbers, sameSetUp }: NumberedChanges): string {
  const order = ['broke', 'cannot tell', 'still wrong', 'fixed', 'still right'];
  const mixedIn = (id: string): readonly string[] => [[old, 'old'] as const, [now, 'new'] as const].flatMap(([{ cases: all, mixUps }, whose]) => all.filter((one) => one.id === id).flatMap((one) => restsOn(one, mixUps, whose)));
  const lines = [...cases]
    .sort((a, b) => order.indexOf(a.change) - order.indexOf(b.change))
    .map((one) => {
      const { id, change, newWarnings } = one;
      const warnings = newWarnings.length > 0 ? `. New honesty warning: ${newWarnings.join(', ')}` : '';
      return `${change.padEnd(11)} ${id} ${results(one)}: ${place(one)}${warnings}${[...shifts(one), ...mixedIn(id)].map((text) => `. ${text}`).join('')}`;
    });
  const lucky = (change: string): string => {
    const count = cases.filter((one) => one.change === change && one.mayBeChance).length;
    return count > 0 ? ` (${String(count)} may be chance)` : '';
  };
  const summary = Object.entries(counts).filter(([, count]) => count > 0).map(([change, count]) => `${String(count)} ${change}${lucky(change)}`);
  return linesOf([
    `${countOf(cases.length, 'case')}: ${summary.join(', ')}`,
    ...mixUpLines(old.mixUps, 'old'),
    ...mixUpLines(now.mixUps, 'new'),
    ...sameSetUpLines(sameSetUp),
    ...lines,
    ...sharedPlaces.filter(({ seenIn }) => seenIn.length > 1).map(({ what, seenIn }) => `${String(seenIn.length)} broken cases start at the same place, ${what}: ${seenIn.join(', ')}`),
    ...columnLines(old, 'old'),
    ...columnLines(now, 'new'),
    ...ownShiftLines(ownNumbers),
    ...shiftLines(numbers),
    ...numberLines(old.numbers, 'old'),
    ...numberLines(now.numbers, 'new'),
    ...leftOut(old, 'old'),
    ...leftOut(now, 'new'),
  ]);
}
