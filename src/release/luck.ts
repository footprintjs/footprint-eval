import { isMostlyLess, isMostlyWorse } from '../chance/index.js';
import type { Moved } from './moves.js';

const isWorse = ({ way }: Moved): boolean => way === 'worse' || way === 'unsure';

/** Can luck explain together what it could explain one by one? */
function explainsAll(every: readonly Moved[]): boolean {
  // What luck cannot explain is no part of this. One question that surely broke would blame the others, and one that was surely fixed would hide them.
  const sure = new Set(every.filter(({ way, mayBeChance }) => way !== 'same' && !mayBeChance).map(({ id }) => id));
  const all = every.filter(({ id }) => !sure.has(id));
  // Every question counts once, by the first respect in which it moved. Otherwise four that broke and four that crash would be two small matters.
  const first = new Map<string, Moved>();
  for (const one of all) if (one.way !== 'same' && !first.has(one.id)) first.set(one.id, one);
  const moved = [...first.values()];
  if (isMostlyWorse(moved.filter(isWorse).length, moved.filter(({ way }) => way === 'better').length)) return false;
  // And how far they fell, for every respect by itself. One question alone was looked at before.
  const respects = new Map<string, Moved[]>();
  for (const one of all) {
    const about = JSON.stringify(one.about);
    if (!respects.has(about)) respects.set(about, []);
    respects.get(about)!.push(one);
  }
  return [...respects.values()].every((some) => some.filter(isWorse).length < 2 || !isMostlyLess(some));
}

/**
 * Everything that got worse: what counts, and what is let through. Usually all of it counts.
 * With `ignoreChance`, what luck alone could explain is let through, unless luck does not explain it all together.
 */
export function sortOut(all: readonly Moved[], ignoreChance: boolean): { readonly counts: readonly Moved[]; readonly letThrough: readonly Moved[] } {
  const worse = all.filter(isWorse);
  const isLetThrough = ignoreChance && explainsAll(all) ? ({ mayBeChance }: Moved): boolean => mayBeChance : () => false;
  return { counts: worse.filter((one) => !isLetThrough(one)), letThrough: worse.filter(isLetThrough) };
}
