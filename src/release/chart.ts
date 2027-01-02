import { flowChart, select } from 'footprintjs';

import type { Asked, Findings } from './findings.js';
import { notesOn } from './notes.js';
import { objectionsTo, type Objection, type Objections } from './objections.js';
import { sentences } from './sentences.js';

/** The rules. All that fit speak, in this order. */
export const releaseRules: readonly { readonly then: Objection; readonly label: string }[] = [
  { then: 'nothing-judged', label: 'no answer could be called right or wrong, and no column you asked for said anything about one' },
  { then: 'mixed-up', label: 'a file seems to belong to the other version' },
  { then: 'broke', label: 'a question is right less often than before' },
  { then: 'crashes', label: 'a question whose right answer nobody knows crashed more often than before' },
  { then: 'wrong', label: 'a question got a wrong answer, and nobody knew that before' },
  { then: 'not-judged', label: 'a run could not be judged' },
  { then: 'old-not-judged', label: 'an old run could not be judged, so a question may have been better before' },
  { then: 'not-read', label: 'a file could not be read' },
  { then: 'column-objects', label: 'a column that you asked for objects, or got worse' },
  { then: 'column-silent', label: 'a column that you asked for broke down, or did not judge an answer that it had to' },
];

type Counts = Record<Objection, number>;
interface State extends Counts {
  isOk: boolean;
  why: readonly string[];
  notes: readonly string[];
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
      scope.notes = notesOn(found!, asked);
    },
    'count',
    { description: 'In what the evaluation or the comparison has found. Nothing is judged again' },
  ).addSelectorFunction('What speaks against it?', (scope) => select(scope, releaseRules.map(({ then, label }) => ({ then, label, when: { [then]: { gt: 0 } } }))), 'against', 'Every rule that fits, not only the first');
  for (const { then, label } of releaseRules) chart.addFunctionBranch(then, then, () => void spoken.set(then, sentences[then](about[then])), `When ${label}`);
  return chart
    .end()
    .addFunction(
      'Say yes or no',
      (scope) => {
        // By what was counted, and not by which rules managed to speak. So a rule that breaks down can never turn a no into a yes.
        const against = releaseRules.filter(({ then }) => scope[then] !== 0);
        scope.why = against.map(({ then, label }) => spoken.get(then) ?? label);
        scope.isOk = against.length === 0;
      },
      'say',
      'Yes only when nothing was counted against it',
    )
    .build();
}
