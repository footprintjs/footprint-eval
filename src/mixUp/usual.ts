import { isHidden, nothing, parts, type Part, type SetUp } from './types.js';

/** One field of a set-up, and in which part of the file it stands. */
export interface Field {
  readonly part: Part;
  readonly path: string;
}

/** What most files of a version say. */
export interface Usual {
  readonly fields: readonly (Field & { readonly value: string })[];
  /** Fields on which no more than half of the files agree, such as a system text with the time of day in it. They tell nothing about a version. */
  readonly varies: readonly string[];
  /** The parts that at least one of its files knows. */
  readonly knows: readonly Part[];
}

/** What a file says in a field. Nothing at all when it does not know that part, or hides it. */
export function saidIn(setUp: SetUp, { part, path }: Field): string | undefined {
  const fields = setUp[part];
  const value = fields?.get(path) ?? nothing;
  return fields === undefined || isHidden(value) ? undefined : value;
}

/** Finds out what most files of a version say about how it was built. */
export function usualOf(setUps: readonly SetUp[]): Usual {
  const fields: (Field & { readonly value: string })[] = [];
  const varies: string[] = [];
  for (const part of parts) {
    for (const path of new Set(setUps.flatMap((one) => [...(one[part]?.keys() ?? [])]))) {
      const said = setUps.flatMap((one) => saidIn(one, { part, path }) ?? []);
      const counts = new Map<string, number>();
      for (const value of said) counts.set(value, (counts.get(value) ?? 0) + 1);
      // Two sets of files that are equally large: the one that came first. That is no proof of which is right, but both are named.
      const [most] = [...counts].sort(([, a], [, b]) => b - a);
      if (most === undefined) continue;
      if (most[1] * 2 > said.length || (counts.size === 2 && said.length > 2)) fields.push({ part, path, value: most[0] });
      else varies.push(path);
    }
  }
  return { fields, varies, knows: parts.filter((part) => setUps.some((one) => one[part] !== undefined)) };
}

/** What most files of a version say in a field. Nothing at all when they do not agree, or when none of them knows that part. */
export function usuallySaid({ fields, varies, knows }: Usual, { part, path }: Field): string | undefined {
  const found = fields.find((one) => one.part === part && one.path === path);
  return found?.value ?? (varies.includes(path) || !knows.includes(part) ? undefined : nothing);
}
