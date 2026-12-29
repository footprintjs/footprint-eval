import { isMostlyWorse } from '../chance/index.js';

/** One question in two versions, in one respect. */
export interface Moved {
  readonly id: string;
  /** `worse` also when the old version could not be judged and the new one is bad. */
  readonly way: 'worse' | 'better' | 'neither';
  readonly mayBeChance?: boolean;
}

/**
 * The questions that got worse and count. Usually all of them.
 * With `ignoreChance` those that may be luck are left out, unless so many got worse together that luck does not explain it.
 */
export function gotWorse(all: readonly Moved[], ignoreChance: boolean): readonly string[] {
  const worse = all.filter(({ way }) => way === 'worse');
  const isLeftOut = ignoreChance && !isMostlyWorse(worse.length, all.filter(({ way }) => way === 'better').length);
  return worse.filter((one) => !(isLeftOut && one.mayBeChance)).map((one) => (one.mayBeChance ? `${one.id} (may be chance)` : one.id));
}
