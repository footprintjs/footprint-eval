import type { Changes } from '../compare/index.js';
import type { Verdicts } from '../judge/index.js';

/** What `evaluate` or `compareVersions` gave back. */
export type Findings = Verdicts | Changes;

/** What shall count besides whether the answers are right. */
export interface Asked {
  /** Columns that may not object, such as `honesty` or a strategy of yours, and that have to judge every answer. After a comparison: that may not get worse, and may not judge less than before. */
  readonly columns?: readonly string[];
  /**
   * Usually every question that broke stops the release. `true` lets those through that luck alone could explain, as long as luck also explains them all together.
   * With three runs or fewer of a question on both sides, luck can explain anything about that one question. So give it five or more.
   */
  readonly ignoreChance?: boolean;
}

/** The new version: the one that shall go out. */
export const newest = (found: Findings): Verdicts => ('after' in found ? found.after : found);
/** Both versions, when there were two. */
export const comparisonIn = (found: Findings): Changes | undefined => ('after' in found ? found : undefined);

/** Refuses what could never stop anything, such as a misspelled column. */
export function admitAsked(found: Findings, asked: Asked): Required<Asked> {
  const { columns = [], ignoreChance = false, ...rest } = asked;
  const strange = Object.keys(rest);
  if (strange.length > 0) throw new TypeError(`"${strange.join('", "')}" means nothing here. There is: columns, ignoreChance`);
  const known = newest(found).columns.map(({ name }) => name).filter((name) => name !== 'correctness');
  for (const name of columns) if (!known.includes(name)) throw new TypeError(`there is no column "${name}". There is: ${known.join(', ')}`);
  return { columns, ignoreChance };
}
