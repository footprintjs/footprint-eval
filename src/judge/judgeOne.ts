import { decide, flowChart, type TypedScope } from 'footprintjs';

import type { Honesty } from '../honesty/index.js';
import type { Item } from './facts.js';
import { otherwise, resultOf, rules, type Facts, type Result, type Rule, type RuleName } from './rules.js';

/** What the fixed rules say about one run and one case. */
export interface Ruling {
  readonly caseId: string;
  readonly runId?: string;
  readonly result: Result;
  /** The rule that decided. */
  readonly because: RuleName;
  /** The same in a sentence. */
  readonly why: string;
  readonly answer?: string;
  /** Something stopped the agent before it was done. Absent when nothing did, or when nobody knows. */
  readonly stoppedEarly?: true;
  /** What the run's own record says about the answer. It never changes the result. */
  readonly honesty?: Honesty;
}

interface State extends Facts {
  item: Item;
}

/** A rule as a sentence. */
export const sentenceOf = (rule: RuleName): string => rules.find(({ then }) => then === rule)?.label ?? otherwise.label;

const verdict = (because: RuleName) => (scope: TypedScope<State>): Ruling => {
  const { caseId, runId, answer, honesty, details, facts } = scope.item;
  return {
    caseId,
    ...(runId !== undefined && { runId }),
    result: resultOf[because],
    because,
    why: details[because] || sentenceOf(because),
    ...(answer !== undefined && { answer }),
    ...(facts.finished === false && { stoppedEarly: true }),
    ...(honesty !== undefined && { honesty }),
  };
};

/** The judge for one run, as a flowchart. Its record says which rule decided, and on which facts. */
export const judgeOne = (theRules: readonly Rule[] = rules) => () => {
  const chart = flowChart<State>('Read the facts', (scope) => void Object.assign(scope, scope.item.facts), 'facts', { description: 'Whether the run ended, whether the tools its case asks for worked, and whether the expected answer is there' }).addDeciderFunction(
    'What does this run show?',
    (scope) => decide(scope, [...theRules], otherwise),
    'judge',
    'Take the first rule that fits. Right is a rule of its own, so a missing fact never counts as right',
  );
  // In the order in which they are tried, so that the drawing shows it.
  for (const rule of [...rules.map(({ then }) => then), otherwise.branch]) chart.addFunctionBranch(rule, `${resultOf[rule]} (${rule})`, verdict(rule), `The result is ${resultOf[rule]}: ${sentenceOf(rule)}`);
  return chart.end().build();
};
