import { isOften, logFactorials } from './mayBeChance.js';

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
