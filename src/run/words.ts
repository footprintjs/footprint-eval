import { runsNeeded } from '../chance/index.js';
import { readRecording, recordingsIn } from '../recording/index.js';
import { countOf, digitsApart, digitsOf } from '../report/index.js';
import type { Sum } from './purse.js';
import type { Kept, Wanted } from './types.js';

/** What was thrown, in a few words. */
export const whatItSays = (error: unknown): string => { const text = error instanceof Error ? error.message : String(error); return text.length > 300 ? `${text.slice(0, 300)}…` : text; };
/** `old, "sent", run 3` */
export const nameOf = ({ version, id, nth }: Pick<Wanted, 'version' | 'id' | 'nth'>): string => `${version}, "${id}", run ${String(nth)}`;

const clock = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
/** When these runs were made, by their own clock: `on 2 Jan 2027, 14:05`, or from when to when. Nothing when no file says it. */
export function whenMade(kept: readonly Kept[]): string {
  const times = kept.flatMap(({ file }) => {
    const { recording } = (recordingsIn(file)[0] ?? {}) as { readonly recording?: { readonly events?: readonly { readonly meta?: { readonly wallClockMs?: unknown } }[] } };
    const at = recording?.events?.[0]?.meta?.wallClockMs;
    return typeof at === 'number' && Number.isFinite(at) && Math.abs(at) < 8e15 ? [at] : [];
  }).sort((a, b) => a - b);
  if (times.length === 0) return '';
  const [first, last] = [clock.format(times[0]), clock.format(times.at(-1))];
  return first === last ? ` made on ${first}` : ` made from ${first} to ${last}`;
}

/** When they were made, and how many of them failed: `, made on 2 Jan 2027, 14:05, of which 3 failed`. */
export function aboutThem(kept: readonly Kept[]): string {
  const when = whenMade(kept);
  const failed = kept.filter(({ file }) => { const run = readRecording(file); return typeof run !== 'string' && run.failed; }).length;
  return `${when === '' ? '' : `,${when}`}${failed === 0 ? '' : `, of which ${String(failed)} failed`}`;
}

/** What will be done, before anything is. */
export function planSentence({ cases, versions, times, savedIn }: { readonly cases: number; readonly versions: number; readonly times: number; readonly savedIn: string }, kept: readonly Kept[], toMake: number): string {
  const all = `${countOf(cases, 'question')}, ${countOf(versions, 'version')}, ${times === 1 ? 'once' : `${String(times)} times`} each.`;
  return kept.length === 0 ? `${all} ${countOf(toMake, 'run')} to make.` : `${all} ${countOf(kept.length, 'run')} ${kept.length === 1 ? 'is' : 'are'} in ${savedIn} already${aboutThem(kept)}. ${toMake === 0 ? 'None' : String(toMake)} to make.`;
}

/** Said when so few runs cannot tell any difference from luck. Nothing when they can, and for one version alone. `times`: how many runs the question with the fewest has. */
export function luckSentence(cases: number, versions: number, times: number): string | undefined {
  // Two versions are judged question by question. More than two share the one time in 20 among all comparisons.
  const needed = runsNeeded(versions > 2 ? cases * (versions - 1) : 1);
  if (versions < 2 || times >= needed) return undefined;
  return `With ${countOf(times, 'run')} of every question no difference can be told from luck${versions > 2 ? ` when ${String(versions)} versions are compared at once` : ''}. That takes ${String(needed)} or more, and with ${String(needed)} only for a question that was never right in one version and is always right in the other.`;
}

const dollarsOf = (sum: number): string => { const digits = digitsOf(sum); return `${digits} dollar${digits === '1' ? '' : 's'}`; };
/** What everything in the folder cost together, whatever it was asked, and of how many runs nobody knows it. With `missing`, why so many runs were not made. */
export function costSentence({ spent, dearest, known, unknown, why = '', limit, runs, missing }: Sum & { readonly limit: number; readonly runs: number; readonly missing: number }): string {
  if (missing > 0) {
    const digits = digitsApart(spent, limit);
    const guessed = unknown === 0 ? '' : ` That counts ${countOf(unknown, 'run')} of unknown cost like the dearest one.`;
    return `${countOf(missing, 'run')} ${missing === 1 ? 'was' : 'were'} not made, because another one could pass the limit: ${digitsOf(spent, digits)} of ${digitsOf(limit, digits)} dollars are spent, and the dearest run cost ${digitsOf(dearest)}.${guessed}`;
  }
  if (unknown === runs) return `What ${runs === 1 ? 'this run' : `the ${String(runs)} runs in the folder`} cost is not known: ${why}.`;
  const rest = unknown === 0 ? '' : ` What ${unknown === 1 ? 'the other one' : `the other ${String(unknown)}`} cost is not known: ${why}.`;
  return `${runs === 1 ? 'This run cost' : `${unknown === 0 ? 'All ' : ''}${countOf(runs - unknown, 'run')} in the folder ${runs - unknown === 1 ? '' : 'together '}cost`} ${dollarsOf(known)}.${rest}`;
}

/** What came of it. */
export function endSentence(made: readonly (Kept & { readonly error?: unknown; readonly hasFailed: boolean })[], kept: readonly Kept[]): string {
  const failed = made.filter(({ hasFailed }) => hasFailed);
  const before = kept.length === 0 ? '' : `${countOf(kept.length, 'run')}${aboutThem(kept).replace(/^, made/, ' made')}`;
  if (made.length === 0) return before === '' ? 'No new run.' : `No new run. Here ${kept.length === 1 ? 'is' : 'are'} the ${before.replace(/^1 run/, 'run')}. What you changed since then, for example in the code of a tool, is not in them.`;
  const beside = before === '' ? '' : `, beside ${before}`;
  const trouble = failed.length === 0 ? '' : ` ${String(failed.length)} of them failed, and ${failed.length === 1 ? 'counts' : 'count'} as wrong. The first: ${nameOf(failed[0]!)}: ${whatItSays(failed[0]!.error)}`;
  return `${countOf(made.length, 'new run')}${beside}.${trouble}`;
}
