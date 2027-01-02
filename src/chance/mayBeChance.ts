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

/**
 * If nothing had changed, how often would luck alone share out the right and the wrong runs at least this unevenly?
 * This is Fisher's exact test, in both directions. It takes the runs as independent of each other.
 */
export function chanceOf(before: Count, after: Count): number {
  const [old, now, right] = [before.right + before.wrong, after.right + after.wrong, before.right + after.right];
  const logs = logFactorials(old + now);
  const choose = (n: number, k: number): number => logs[n]! - logs[k]! - logs[n - k]!;
  const oddsOf = (rightBefore: number): number => Math.exp(choose(old, rightBefore) + choose(now, right - rightBefore) - choose(old + now, right));
  const seen = oddsOf(before.right) * (1 + rounding);
  let sum = 0;
  for (let k = Math.max(0, right - now); k <= Math.min(old, right); k++) sum += oddsOf(k) <= seen ? oddsOf(k) : 0;
  return Math.min(sum, 1);
}

/**
 * True when luck alone makes such a difference more than once in 20 times.
 * When you look at several things at once, one of them differs by luck more easily. So `among` how many you look shares out that one time in 20 (Bonferroni).
 */
export const mayBeChance = (before: Count, after: Count, among = 1): boolean => isOften(chanceOf(before, after), among);

/** How often every question has to be asked in both versions before any difference can be told from luck. Even then only one that could not be larger: never right before, and always right now. */
export function runsNeeded(among = 1): number {
  let times = 1;
  while (mayBeChance({ right: 0, wrong: times }, { right: times, wrong: 0 }, among)) times++;
  return times;
}

/** Is this more than one time in 20, shared out among all the things you look at? */
export const isOften = (chance: number, among: number): boolean => chance > (0.05 / among) * (1 + rounding);
