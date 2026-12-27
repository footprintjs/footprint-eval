import { mentions } from '../wording/index.js';
import type { Case, Expectation } from './types.js';
import { wordings } from './wordings.js';

/** Something must be said, and every wording of it is forbidden. */
const demandsWhatIsForbidden = (one: Expectation, other: Expectation): boolean =>
  (one.says ?? []).map(wordings).some((some) => some.every((said) => (other.neverSays ?? []).some((never) => mentions(said, never))));

/** Says and never says the same thing, so no answer could ever be right. */
export const contradictsItself = (expect: Expectation): boolean => demandsWhatIsForbidden(expect, expect);

/** The other cases that ask the same question and can never be right together with this one. */
export function conflictsOf(mine: Case, all: readonly Case[]): readonly string[] {
  return all
    .filter((other) => other !== mine && other.question === mine.question)
    .filter((other) => demandsWhatIsForbidden(mine.expect, other.expect) || demandsWhatIsForbidden(other.expect, mine.expect))
    .map((other) => other.id);
}
