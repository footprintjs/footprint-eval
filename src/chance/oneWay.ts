import { isOften, logFactorials, waysToShare, type Count } from './mayBeChance.js';

/** If a change went either way as easily as a coin falls, how often would at least this many of them be for the worse? */
export function chanceOfWorse(worse: number, better: number): number {
  const all = worse + better;
  const logs = logFactorials(all);
  let sum = 0;
  for (let k = worse; k <= all; k++) sum += Math.exp(logs[all]! - logs[k]! - logs[all - k]! - all * Math.LN2);
  return Math.min(sum, 1);
}

/**
 * True when more got worse than got better, and luck alone makes that so uneven once in 20 times at most.
 * Every single question may be luck while all of them together are not. It takes five for the worse and none for the better.
 */
export const isMostlyWorse = (worse: number, better: number): boolean => !isOften(chanceOfWorse(worse, better), 1);

/** One question: how it came out in the old version and in the new one. */
export interface OneQuestion {
  readonly before: Count;
  readonly after: Count;
}

/** If nothing had changed in any question, how often would all of them together have this few right runs in the new version, or fewer? */
export function chanceOfSoFew(questions: readonly OneQuestion[]): number {
  // How likely every number of right runs is, above the smallest number there can be. One question after the other is added.
  let [odds, seen] = [[1], 0];
  for (const { before, after } of questions) {
    const more = waysToShare(before, after);
    seen += after.right - more.least;
    if (more.odds.length === 1) continue;
    const next = new Array<number>(odds.length + more.odds.length - 1).fill(0);
    odds.forEach((one, i) => more.odds.forEach((other, j) => { next[i + j]! += one * other; }));
    odds = next;
  }
  return Math.min(odds.slice(0, seen + 1).reduce((sum, one) => sum + one, 0), 1);
}

/** True when the new version has fewer right runs, and luck alone makes them so few once in 20 times at most. It counts how far every question fell, and not only how many fell. */
export const isMostlyLess = (questions: readonly OneQuestion[]): boolean => !isOften(chanceOfSoFew(questions), 1);
