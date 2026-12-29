import { isOften, logFactorials } from './mayBeChance.js';

/** The numbers of one question, such as the seconds of every run, in both versions. */
export interface Numbered {
  readonly before: readonly number[];
  readonly after: readonly number[];
}

/** One question, cut into a lower and a higher half: how many runs of the new version lie in the higher one, and how likely each count is by luck. */
interface Halves {
  readonly seen: number;
  readonly odds: readonly number[];
  /** How far apart the middles of the two halves lie, whichever version is in them. */
  readonly apart: number;
}

/** Where to cut, so that both halves are as even as equal numbers allow. It looks at the numbers alone and not at their version, or luck could not be counted. */
function cutIn(sorted: readonly number[]): number | undefined {
  const cuts = sorted.flatMap((value, at) => (at > 0 && sorted[at - 1]! < value ? [at] : []));
  return cuts.sort((a, b) => Math.abs(2 * a - sorted.length) - Math.abs(2 * b - sorted.length))[0];
}

/** Nothing when all runs of a question have the same number, because then no version can be higher. */
function halvesOf({ before, after }: Numbered): Halves | undefined {
  const sorted = [...before, ...after].sort((a, b) => a - b);
  const cut = cutIn(sorted);
  if (cut === undefined) return undefined;
  const [all, now, high] = [sorted.length, after.length, sorted.length - cut];
  const logs = logFactorials(all);
  const choose = (n: number, k: number): number => (k < 0 || k > n ? -Infinity : logs[n]! - logs[k]! - logs[n - k]!);
  const [low, top] = [sorted[Math.floor((cut - 1) / 2)]!, sorted[cut + Math.floor(high / 2)]!];
  return { apart: top - low, seen: after.filter((value) => value >= sorted[cut]!).length, odds: Array.from({ length: now + 1 }, (_, k) => Math.exp(choose(high, k) + choose(all - high, now - k) - choose(all, now))) };
}

/** How likely every sum is, when both are left to luck and each step of `b` counts `weight` times. */
function together(a: readonly number[], b: readonly number[], weight: number): readonly number[] {
  const sums = new Array<number>(a.length + (b.length - 1) * weight).fill(0);
  a.forEach((x, i) => b.forEach((y, j) => { sums[i + j * weight]! += x * y; }));
  return sums;
}

/** A question whose numbers lie far apart counts up to ten times. Without this, many questions that hardly moved would drown a few that became three times as slow. */
const most = 10;

/**
 * If nothing had changed, how often would luck alone put at least this many runs of the new version into the higher half of their question, or into the lower one?
 * Counted exactly, and doubled, because it could have gone either way. How much a question counts depends on its numbers and never on their version, so the count stays exact.
 */
export function chanceOfShift(questions: readonly Numbered[], to: 'more' | 'less'): number {
  const halves = questions.flatMap((one) => halvesOf(one) ?? []);
  const widest = halves.reduce((far, one) => Math.max(far, one.apart), 0);
  const weightOf = ({ apart }: Halves): number => Math.max(Math.round((most * apart) / widest), 1);
  const seen = halves.reduce((sum, one) => sum + one.seen * weightOf(one), 0);
  const odds = halves.reduce((sum, one) => together(sum, one.odds, weightOf(one)), [1] as readonly number[]);
  return Math.min(2 * odds.filter((_, k) => (to === 'more' ? k >= seen : k <= seen)).reduce((sum, one) => sum + one, 0), 1);
}

/** True when luck alone makes such a shift more than once in 20 times. `among` is how many numbers you look at, as in `mayBeChance`. */
export const shiftMayBeChance = (questions: readonly Numbered[], to: 'more' | 'less', among = 1): boolean => isOften(chanceOfShift(questions, to), among);
