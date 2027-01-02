const longest = 80;
/** How much stands before the place where two long texts begin to differ. */
const before = 30;

/** Two values as a person can compare them. Two long texts often begin alike, so they are shown from just before the place where they part. */
export function shown(one: string, other: string): readonly [string, string] {
  const [a, b] = [[...one], [...other]];
  const parted = a.findIndex((letter, i) => letter !== b[i]);
  const at = parted === -1 ? a.length : parted;
  const from = at < longest - before ? 0 : at - before;
  const cut = (letters: readonly string[]): string => `${from > 0 ? '…' : ''}${letters.slice(from, from + longest).join('')}${letters.length > from + longest ? '…' : ''}`;
  return [cut(a), cut(b)];
}
