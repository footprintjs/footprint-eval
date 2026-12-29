import type { Verdicts } from '../judge/index.js';
import { countOf, linesOf } from '../report/index.js';
import { agreement, type Agreement, type Apart, type Compared } from './agreement.js';

/** The longest list a person still reads. The object holds all of it. */
const most = 20;
const start = (text: string): string => (text.length > 200 ? `${text.slice(0, 199)}…` : text);
const apartLine = (column: string) => ({ caseId, runId, answer, people, other }: Apart): string => `- ${caseId} (run ${runId}): ${start(people.why)}. ${column} says ${other.verdict}: ${start(other.why)}. The answer: ${start(answer)}`;
const part = (verdict: string, { people, same, cannotTell }: Compared): string =>
  people === 0 ? `Your people call none ${verdict}` : `Your people call ${String(people)} ${verdict}, and it says the same about ${String(same)} of them${cannotTell === 0 ? '' : ` and cannot tell about ${String(cannotTell)}`}`;

/** How often one column says the same as your people, in one line. */
export function agreementLine({ column, good, bad, noVerdict }: Omit<Agreement, 'apart'>): string {
  const all = good.people + bad.people;
  return [
    ...(all === 0 ? [`${column}: nothing to compare yet`] : [`${column}: the same as your people about ${String(good.same + bad.same)} of ${countOf(all, 'answer')}`, part('bad', bad), part('good', good)]),
    ...(noVerdict === 0 ? [] : [`Not compared: ${countOf(noVerdict, all === 0 ? 'answer' : 'more answer')} without a verdict of your people`]),
  ].map((sentence) => `${sentence}.`).join(' ');
}

function linesFor(one: Agreement): readonly string[] {
  const { column, apart } = one;
  return [
    agreementLine(one),
    ...apart.slice(0, most).map(apartLine(column)),
    ...(apart.length > most ? [`and ${countOf(apart.length - most, 'more answer')}`] : []),
  ];
}

/** How often each column agrees with your people, as plain text, with every answer about which they say the opposite. */
export function agreementText(evaluation: Pick<Verdicts, 'cases'>): string {
  const all = agreement(evaluation);
  return linesOf(all.length === 0 ? ['Nothing to compare: no column has one of the same name from your people beside it.'] : all.flatMap(linesFor));
}
