import type { Verdicts } from '../judge/index.js';
import { countOf, linesOf } from '../report/index.js';
import { agreement, type Agreement, type Apart } from './agreement.js';

/** The longest list a person still reads. The object holds all of it. */
const most = 20;
const start = (text: string): string => (text.length > 200 ? `${text.slice(0, 199)}…` : text);
const apartLine = (column: string) => ({ caseId, runId, answer, people, other }: Apart): string => `- ${caseId} (run ${runId}): ${start(people.why)}. ${column} says ${other.verdict}: ${start(other.why)}. The answer: ${start(answer)}`;
const half = (verdict: string, { people, same }: Agreement['good']): string => (people === 0 ? `Your people call none ${verdict}` : `Your people call ${String(people)} ${verdict}, and it says the same about ${String(same)} of them`);

function linesFor({ column, good, bad, open, apart }: Agreement): readonly string[] {
  const all = good.people + bad.people;
  return [
    `${column}: the same as your people about ${String(good.same + bad.same)} of ${countOf(all, 'answer')}. ${half('bad', bad)}. ${half('good', good)}.${open === 0 ? '' : ` ${countOf(open, 'more answer')} cannot be compared, because one of the two could not tell.`}`,
    ...apart.slice(0, most).map(apartLine(column)),
    ...(apart.length > most ? [`and ${countOf(apart.length - most, 'more answer')}`] : []),
  ];
}

/** How often each column agrees with your people, as plain text, with every answer about which they say the opposite. */
export function agreementText(evaluation: Pick<Verdicts, 'cases'>): string {
  const all = agreement(evaluation);
  return linesOf(all.length === 0 ? ['Nothing to compare: no column has one of the same name from your people beside it.'] : all.flatMap(linesFor));
}
