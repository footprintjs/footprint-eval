import type { Changes } from '../compare/index.js';
import type { Verdicts } from '../judge/index.js';
import type { SameSetUp, WithMixUps } from '../mixUp/index.js';

/** What `evaluate` or `compareVersions` gave back. */
export type Findings = (Verdicts & WithMixUps) | (Changes & { readonly before: WithMixUps; readonly after: WithMixUps; readonly sameSetUp?: SameSetUp });
/** Both versions, side by side. */
export type Compared = Extract<Findings, Changes>;

/** What shall count besides whether the answers are right. */
export interface Asked {
  /** Columns that may not object, such as `honesty` or a strategy of yours, and that have to judge every answer. After a comparison: that may not get worse, and may not judge a smaller part of the answers than before. A run that crashed is no answer. */
  readonly columns?: readonly string[];
}

/** The new version: the one that shall go out. */
export const newest = (found: Findings): Verdicts & WithMixUps => ('after' in found ? found.after : found);
/** Both versions, when there were two. */
export const comparisonIn = (found: Findings): Compared | undefined => ('after' in found ? found : undefined);

/** Refuses what could never stop anything, such as a misspelled column. */
export function admitAsked(found: Findings, asked: Asked): Required<Asked> {
  const { columns = [], ...rest } = asked;
  const strange = Object.keys(rest);
  if (strange.length > 0) throw new TypeError(`"${strange.join('", "')}" means nothing here. There is: columns`);
  const known = newest(found).columns.map(({ name }) => name).filter((name) => name !== 'correctness');
  for (const name of columns) if (!known.includes(name)) throw new TypeError(`there is no column "${name}". There is: ${known.join(', ')}`);
  return { columns: [...new Set(columns)] };
}
