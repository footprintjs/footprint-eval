import { flowChart, select } from 'footprintjs';

import type { Asked, Findings } from './findings.js';
import { objectionsTo, sentences, type Objection, type Objections } from './objections.js';

/** The rules. All that fit speak, in this order. */
export const releaseRules: readonly { readonly then: Objection; readonly label: string }[] = [
  { then: 'nothing-judged', label: 'no answer could be called right or wrong, and no column you asked for said anything' },
  { then: 'broke', label: 'a question is right less often than before' },
  { then: 'crashes', label: 'a question whose right answer nobody knows crashed more often than before' },
  { then: 'wrong', label: 'a question got a wrong answer, and nobody knew that before' },
  { then: 'not-judged', label: 'a run could not be judged' },
  { then: 'not-read', label: 'a file could not be read' },
  { then: 'column-objects', label: 'a column that you asked for objects, or got worse' },
  { then: 'column-silent', label: 'a column that you asked for said nothing at all, or broke down' },
];

type Counts = Record<Objection, number>;
interface State extends Counts {
  about: Objections;
  said: Partial<Record<Objection, string>>;
  why: readonly string[];
}

/** May it go out? The record of this flowchart holds what was counted, which rules spoke, and why. */
export function releaseChart(found: Findings | undefined, asked: Required<Asked>) {
  const spoken = new Map<Objection, string>();
  let about: Objections;
  const chart = flowChart<State>(
    'Count what speaks against it',
    (scope) => {
      about = objectionsTo(found!, asked);
      for (const { then } of releaseRules) scope[then] = about[then].length;
    },
    'count',
    { description: 'In what the evaluation or the comparison has found. Nothing is judged again' },
  ).addSelectorFunction('What speaks against it?', (scope) => select(scope, releaseRules.map(({ then, label }) => ({ then, label, when: { [then]: { gt: 0 } } }))), 'against', 'Every rule that fits, not only the first');
  for (const { then, label } of releaseRules) chart.addFunctionBranch(then, then, () => void spoken.set(then, sentences[then](about[then])), `When ${label}`);
  return chart
    .end()
    .addFunction('Say yes or no', (scope) => { scope.why = releaseRules.flatMap(({ then }) => spoken.get(then) ?? []); }, 'say', 'Yes only when no rule spoke')
    .build();
}
