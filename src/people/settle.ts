import type { Opinion, Verdict } from '../strategy/index.js';
import type { Said } from './file.js';

/** How many people pressed each button for one answer. */
export type Count = Readonly<Record<Said, number>>;

const verdicts: readonly Verdict[] = ['good', 'bad', 'cannot tell'];
/** `1 person`, `2 people`. */
export const peopleOf = (count: number): string => (count === 1 ? '1 person' : `${String(count)} people`);

/** Many people, one verdict. More than half decides, and without that nobody can tell. Who does not know the subject is counted beside it, and never as a verdict. */
export function settle(count: Count): Opinion {
  const [judged, away] = [verdicts.reduce((sum, verdict) => sum + count[verdict], 0), count['not my subject']];
  if (judged === 0) return { verdict: 'cannot tell', why: `it was not the subject of ${peopleOf(away)}, and nobody else judged it` };
  const winner = verdicts.find((verdict) => count[verdict] * 2 > judged);
  const others = verdicts.filter((verdict) => verdict !== winner && count[verdict] > 0).map((verdict) => `${String(count[verdict])} ${verdict}`).join(', ');
  const said = winner === undefined ? `${peopleOf(judged)} do not agree: ${others}` : judged === 1 ? `1 person says ${winner}` : `${String(count[winner])} of ${peopleOf(judged)} say ${winner}${others === '' ? '' : `, and ${others}`}`;
  return { verdict: winner ?? 'cannot tell', why: `${said}${away === 0 ? '' : `. It was not the subject of ${String(away)} more`}` };
}
