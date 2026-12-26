import type { CaseChange, Changes } from '../compare/index.js';
import { leftOut } from './leftOut.js';

const some = (places: readonly string[]): string => [...places.slice(0, 5), ...(places.length > 5 ? [`and ${String(places.length - 5)} more`] : [])].join(', ');

const place = ({ change, difference }: CaseChange): string => {
  if (difference.found === 'no') {
    if (difference.varying.length === 0) return 'no difference in the record';
    // Never "no difference" here: the real change can hide in a place that varies anyway.
    return change === 'still right' ? 'it differs only where the old runs differ too' : `it differs only where the old runs differ too, so look there: ${some(difference.varying)}`;
  }
  if (difference.found === 'unknown') return `where it started is unknown: ${difference.why}`;
  const { step, of, event, field, before, after } = difference;
  return `first difference at step ${String(step)} of ${String(of)}, ${event}${field === undefined ? '' : ` ${field}`}: ${before} -> ${after}`;
};

/** A comparison as plain text, broken cases first. */
export function changesText({ before: old, after: now, cases, counts, sharedPlaces }: Changes): string {
  const order = ['broke', 'cannot tell', 'still wrong', 'fixed', 'still right'];
  const lines = [...cases]
    .sort((a, b) => order.indexOf(a.change) - order.indexOf(b.change))
    .map((one) => {
      const { id, change, before, after, newWarnings } = one;
      const results = change === 'cannot tell' ? ` (${before} -> ${after})` : '';
      const warnings = newWarnings.length > 0 ? `. New honesty warning: ${newWarnings.join(', ')}` : '';
      return `${change.padEnd(11)} ${id}${results}: ${place(one)}${warnings}`;
    });
  return [
    Object.entries(counts).filter(([, count]) => count > 0).map(([change, count]) => `${String(count)} ${change}`).join(', '),
    ...lines,
    ...sharedPlaces.filter(({ seenIn }) => seenIn.length > 1).map(({ what, seenIn }) => `${String(seenIn.length)} broken cases start at the same place, ${what}: ${seenIn.join(', ')}`),
    ...leftOut(old, 'old'),
    ...leftOut(now, 'new'),
  ].join('\n');
}
