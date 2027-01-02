import type { CaseResult } from '../judge/index.js';
import { mixUpsBetween, type MixUp, type Read } from '../mixUp/index.js';
import type { SameSetUps, TableVersion } from './types.js';

/** One version with its files, and what came of them. */
export interface ReadVersion {
  readonly name: string;
  readonly read: Read;
  readonly cases: readonly CaseResult[];
}

/** With many versions, nobody knows to which of them such a file belongs. So it is only said that it is another set-up. Each file is named once. */
function named(mixUps: readonly MixUp[]): TableVersion['mixUps'] {
  const seen = new Set<string>();
  return mixUps.filter(({ at }) => !seen.has(String(at)) && seen.add(String(at))).map(({ otherVersion: _, ...rest }) => rest);
}

/** Looks for files in the wrong version, each version beside the one that all are compared with, and for any two versions that describe the same set-up. */
export function mixedIn(versions: readonly ReadVersion[], against: string): { readonly mixUps: ReadonlyMap<string, TableVersion['mixUps']>; readonly sameSetUps: readonly SameSetUps[] } {
  const found = new Map<string, MixUp[]>(versions.map(({ name }) => [name, []]));
  const sameSetUps: SameSetUps[] = [];
  versions.forEach((one, at) => {
    for (const other of versions.slice(at + 1)) {
      const { before, after, sameSetUp } = mixUpsBetween(one.read, other.read, { before: one.cases, after: other.cases });
      if (sameSetUp) sameSetUps.push({ versions: [one.name, other.name], ...sameSetUp });
      if (one.name !== against && other.name !== against) continue;
      found.get(one.name)!.push(...before);
      found.get(other.name)!.push(...after);
    }
  });
  return { mixUps: new Map([...found].map(([name, some]) => [name, named(some)])), sameSetUps };
}
