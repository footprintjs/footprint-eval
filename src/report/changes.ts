import type { Changes } from '../compare/index.js';
import type { Comparison } from '../difference/index.js';

const place = (difference: Comparison): string => {
  if (difference.found === 'no') return 'no difference in the record';
  if (difference.found === 'unknown') return `where it started is unknown: ${difference.why}`;
  const { step, of, event, field, before, after } = difference;
  return `first difference at step ${String(step)} of ${String(of)}, ${event}${field === undefined ? '' : ` ${field}`}: ${before} -> ${after}`;
};

/** A comparison as plain text, broken cases first. */
export function changesText({ cases, counts, sharedPlaces }: Changes): string {
  const order = ['broke', 'cannot tell', 'still wrong', 'fixed', 'still right'];
  const lines = [...cases]
    .sort((a, b) => order.indexOf(a.change) - order.indexOf(b.change))
    .map(({ id, change, before, after, difference, newWarnings }) => {
      const results = change === 'cannot tell' ? ` (${before} -> ${after})` : '';
      const warnings = newWarnings.length > 0 ? `. New honesty warning: ${newWarnings.join(', ')}` : '';
      return `${change.padEnd(11)} ${id}${results}: ${place(difference)}${warnings}`;
    });
  return [
    Object.entries(counts).filter(([, count]) => count > 0).map(([change, count]) => `${String(count)} ${change}`).join(', '),
    ...lines,
    ...sharedPlaces.filter(({ seenIn }) => seenIn.length > 1).map(({ what, seenIn }) => `${String(seenIn.length)} broken cases start at the same place, ${what}: ${seenIn.join(', ')}`),
  ].join('\n');
}
