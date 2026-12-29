import { mentions } from '../wording/index.js';
import { mayMeet } from './asks.js';
import type { Case } from './types.js';
import { wordings } from './wordings.js';

const forbids = ({ expect }: Case, said: string): boolean => (expect.neverSays ?? []).some((never) => mentions(said, never));

/** What a case must say, each thing with the wordings that the case itself allows. */
const wantedBy = (one: Case): readonly (readonly string[])[] => (one.expect.says ?? []).map((wanted) => wordings(wanted).filter((said) => !forbids(one, said)));

/**
 * The cases that together forbid every wording of one thing. Empty as long as one wording is allowed.
 * A case whose part the others do anyway is left out: it is not to blame.
 */
function forbidders(some: readonly string[], among: readonly Case[]): readonly Case[] {
  const perWording = some.map((said) => among.filter((one) => forbids(one, said)));
  if (perWording.some((who) => who.length === 0)) return [];
  return among.filter((one) => perWording.some((mine) => mine.includes(one) && perWording.every((who) => who.includes(one) || who.some((other) => !mine.includes(other)))));
}

/** Says and never says the same thing, so no answer could ever be right. */
export const contradictsItself = (one: Case): boolean => wantedBy(one).some((some) => some.length === 0);

/** The other cases that ask the same and, taken together, can never be right with this one. */
export function conflictsOf(mine: Case, all: readonly Case[]): readonly string[] {
  const near = all.filter((one) => mayMeet(one, mine));
  // Cases that ask after different things never meet in one run. So those that take any run are held against each kind by itself.
  const anywhere = near.filter(({ after }) => after === undefined);
  const kinds = new Map(near.filter(({ after }) => after !== undefined).map((one) => [JSON.stringify(one.after), one]));
  const against = new Set([anywhere, ...[...kinds.values()].map((kind) => near.filter((one) => mayMeet(one, kind)))].flatMap((some) => conflictsAmong(mine, some)));
  return near.filter((one) => against.has(one)).map(({ id }) => id);
}

/** The same among cases that one run could all be. */
function conflictsAmong(mine: Case, same: readonly Case[]): readonly Case[] {
  if (same.length < 2 || !same.includes(mine)) return [];
  const against = same.flatMap((one) =>
    wantedBy(one).flatMap((some) => {
      const together = forbidders(some, same);
      if (one === mine) return together;
      const left = some.filter((said) => !forbids(mine, said));
      return together.includes(mine) ? [one, ...together.filter((other) => left.some((said) => forbids(other, said)))] : [];
    }),
  );
  return same.filter((other) => other !== mine && against.includes(other));
}
