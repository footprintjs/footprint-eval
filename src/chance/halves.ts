import { isOften, logFactorials } from './mayBeChance.js';

/** The numbers of one question, such as the seconds of every run, in both versions. */
export interface Numbered {
  readonly before: readonly number[];
  readonly after: readonly number[];
}

/** One question, cut into a lower and a higher half: how many runs of the new version lie in the higher one, and how likely each count is by luck. */
interface Halves {
  readonly seen: number;
  /** Above 0 when more of the new runs than of the old ones lie in the higher half, below 0 when fewer do. */
  readonly over: number;
  readonly odds: readonly number[];
  /** How much this question counts, 1 to 40. */
  readonly weight: number;
}

/** Where to cut, so that both halves are as even as equal numbers allow. It looks at the numbers alone and not at their version, or luck could not be counted. */
function cutIn(sorted: readonly number[]): number | undefined {
  const cuts = sorted.flatMap((value, at) => (at > 0 && sorted[at - 1]! < value ? [at] : []));
  return cuts.sort((a, b) => Math.abs(2 * a - sorted.length) - Math.abs(2 * b - sorted.length))[0];
}

/** A question counts 10 when its higher half is half as much again as its lower one, less when they lie closer, and 40 from five times as much. */
const [ten, forty, enough] = [10, 40, 1.5];

/**
 * Without weights, many questions that hardly moved would drown a few that became three times as slow.
 * They look at nothing but the numbers of this one question, whichever version they are of. So the count stays exact, and a run that hung makes no other question count less.
 * More than 10 only with three runs or more in both halves. With fewer, one run that hung could be all there is to see.
 */
function weightOf(low: readonly number[], high: readonly number[]): number {
  // The middle one of each half. Of two, the one nearer to the cut.
  const [small, large] = [low[Math.floor(low.length / 2)]!, high[Math.floor((high.length - 1) / 2)]!];
  // Below zero, the one that lies further from it is the lower one. Across zero nothing is so many times as much, and it counts as far apart.
  const apart = small > 0 ? large / small : large < 0 ? small / large : Infinity;
  return Math.min(Math.max(Math.round((ten * Math.log(apart)) / Math.log(enough)), 1), Math.min(low.length, high.length) < 3 ? ten : forty);
}

/** Nothing when all runs of a question have the same number, because then no version can be higher. */
function halvesOf({ before, after }: Numbered): Halves | undefined {
  const sorted = [...before, ...after].sort((a, b) => a - b);
  const cut = cutIn(sorted);
  if (cut === undefined) return undefined;
  const [all, now, high] = [sorted.length, after.length, sorted.length - cut];
  const logs = logFactorials(all);
  const choose = (n: number, k: number): number => (k < 0 || k > n ? -Infinity : logs[n]! - logs[k]! - logs[n - k]!);
  const seen = after.filter((value) => value >= sorted[cut]!).length;
  return { weight: weightOf(sorted.slice(0, cut), sorted.slice(cut)), seen, over: seen * all - now * high, odds: Array.from({ length: now + 1 }, (_, k) => Math.exp(choose(high, k) + choose(all - high, now - k) - choose(all, now))) };
}

/** So unlikely that all of them together change nothing here. Leaving them out keeps many runs fast. */
const never = 1e-25;

/** How likely every sum is, when both are left to luck and each step of `b` counts `weight` times. */
function together(a: Float64Array, b: readonly number[], weight: number): Float64Array {
  const sums = new Float64Array(a.length + (b.length - 1) * weight);
  a.forEach((x, i) => { if (x > never) b.forEach((y, j) => { sums[i + j * weight]! += x * y; }); });
  return sums;
}

/**
 * If nothing had changed, how often would luck alone put at least this many runs of the new version into the higher half of their question, and how often into the lower one?
 * Counted exactly, and doubled, because it could have gone either way.
 */
function chancesOf(questions: readonly Numbered[]): { readonly more: number; readonly less: number } {
  const halves = questions.flatMap((one) => halvesOf(one) ?? []);
  const seen = halves.reduce((sum, one) => sum + one.seen * one.weight, 0);
  const odds = halves.reduce<Float64Array>((sum, one) => together(sum, one.odds, one.weight), Float64Array.of(1));
  const twice = (some: Float64Array): number => Math.min(2 * some.reduce((sum, one) => sum + one, 0), 1);
  return { more: twice(odds.subarray(seen)), less: twice(odds.subarray(0, seen + 1)) };
}

/** Which way one question went, by the halves that `clearShift` counts too. So whenever that one names a way, some question went this way, whatever a single run does to the averages. */
export function wayOf(question: Numbered): 'more' | 'less' | undefined {
  const { over = 0 } = halvesOf(question) ?? {};
  return over === 0 ? undefined : over > 0 ? 'more' : 'less';
}

/** How often luck alone would shift the numbers of the new version at least so far in this direction. */
export const chanceOfShift = (questions: readonly Numbered[], to: 'more' | 'less'): number => chancesOf(questions)[to];

/** Which way the new version clearly went, or nothing when luck alone makes such a shift more than once in 20 times. `among` is how many numbers you look at, as in `mayBeChance`. */
export function clearShift(questions: readonly Numbered[], among = 1): 'more' | 'less' | undefined {
  const chances = chancesOf(questions);
  return (['more', 'less'] as const).find((to) => !isOften(chances[to], among));
}
