import { createHash } from 'node:crypto';
import { join } from 'node:path';

import type { Wanted } from './types.js';

/**
 * A name as a part of a path. A plain one stays as it is. In any other, what a path cannot hold is left out, and the first letters of its fingerprint are added.
 * So no name leads out of the folder, and `A` and `a` stay two files on a computer that takes them for one.
 */
export function fileName(name: string): string {
  if (/^[a-z0-9][a-z0-9_-]{0,59}$/.test(name)) return name;
  const plain = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-/, '').slice(0, 40).replace(/-$/, '');
  return `${plain === '' ? 'name' : plain}-${createHash('sha256').update(name).digest('hex').slice(0, 8)}`;
}

/** Where a run is saved: `runs/old/sent.1.json`. */
export const pathOf = (savedIn: string, { version, id, nth }: Pick<Wanted, 'version' | 'id' | 'nth'>): string => join(savedIn, fileName(version), `${fileName(id)}.${String(nth)}.json`);
/** The folder of a version for runs that must not be mixed with the others. */
export const ASIDE = 'set-aside';
/** Where such a run goes: `runs/old/set-aside/sent.1.1798876983925.json`. `at` is the time, so no later run takes its place. */
export const asidePathOf = (savedIn: string, { version, id, nth }: Pick<Wanted, 'version' | 'id' | 'nth'>, at: number): string => join(savedIn, fileName(version), ASIDE, `${fileName(id)}.${String(nth)}.${String(at)}.json`);
/** How many runs of a question a folder can hold is not known before, so they are found by their names. */
export function nthOf(file: string, id: string): number | undefined {
  const [start, end] = [`${fileName(id)}.`, '.json'];
  const nth = file.startsWith(start) && file.endsWith(end) ? file.slice(start.length, -end.length) : '';
  return /^[1-9]\d{0,8}$/.test(nth) ? Number(nth) : undefined;
}
/** Is this file named as `pathOf` names a run, whatever it was asked? */
export const isNamedAsRun = (file: string): boolean => /^[a-z0-9][a-z0-9_-]*\.[1-9]\d{0,8}\.json$/.test(file);
