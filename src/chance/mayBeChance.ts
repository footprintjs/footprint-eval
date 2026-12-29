/** How the runs of one version came out. */
export interface Count {
  readonly right: number;
  readonly wrong: number;
}

/** Far more than the sums below can be off, and far less than any real difference between two chances. */
const rounding = 1e-9;

/** The logarithm of k! for every k up to n, because the numbers themselves soon get too long. */
export function logFactorials(n: number): readonly number[] {
  const logs = [0];
  for (let k = 1; k <= n; k++) logs.push(logs[k - 1]! + Math.log(k));
  return logs;
}

/** Every way to share out the same right and wrong runs between the two versions. `least` is the smallest number of right ones the new version can get, and `odds` how likely that is, then one more, and so on. */
export function waysToShare(before: Count, after: Count): { readonly least: number; readonly odds: readonly number[] } {
  const [old, now, right] = [before.right + before.wrong, after.right + after.wrong, before.right + after.right];
  const logs = logFactorials(old + now);
  const choose = (n: number, k: number): number => logs[n]! - logs[k]! - logs[n - k]!;
  const [least, most] = [Math.max(0, right - old), Math.min(now, right)];
  return { least, odds: Array.from({ length: most - least + 1 }, (_, i) => Math.exp(choose(now, least + i) + choose(old, right - least - i) - choose(old + now, right))) };
}

/**
 * If nothing had changed, how often would luck alone share out the right and the wrong runs at least this unevenly?
 * This is Fisher's exact test, in both directions. It takes the runs as independent of each other.
 */
export function chanceOf(before: Count, after: Count): number {
  const { least, odds } = waysToShare(before, after);
  const seen = odds[after.right - least]! * (1 + rounding);
  return Math.min(odds.reduce((sum, one) => sum + (one <= seen ? one : 0), 0), 1);
}

/**
 * True when luck alone makes such a difference more than once in 20 times.
 * When you look at several things at once, one of them differs by luck more easily. So `among` how many you look shares out that one time in 20 (Bonferroni).
 */
export const mayBeChance = (before: Count, after: Count, among = 1): boolean => isOften(chanceOf(before, after), among);

/** Is this more than one time in 20, shared out among all the things you look at? */
export const isOften = (chance: number, among: number): boolean => chance > (0.05 / among) * (1 + rounding);
