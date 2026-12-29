import { decide, flowChart, type RunnableFlowChart } from 'footprintjs';

import type { Opinion } from '../strategy/index.js';
import type { OrStop } from './failure.js';

/** What is known before anything is asked. */
export interface Found {
  readonly opinion?: Opinion | undefined;
  /** The same was being asked by another look, and that one was not sent. */
  readonly sameNotSent: boolean;
}

export interface LookParts {
  /** False when there is nothing to compare the answer with. */
  readonly comparable: boolean;
  /** The reason to give then. Without it: the case does not say what the answer should say. */
  readonly whyNot?: string;
  readonly findSaved: () => Promise<Found>;
  /** Built, and its code loaded, only when there is something to ask. */
  readonly askChart: () => Promise<RunnableFlowChart<any, any>>;
  readonly orStop: OrStop;
}

/** What a look ends with. Without a verdict it was not asked, or something failed. */
export type Said = Partial<Opinion>;
interface State extends Partial<Record<keyof Opinion, unknown>> {
  comparable: boolean;
  known: boolean;
  sameNotSent: boolean;
}

const rules = [
  { then: 'nothing-to-compare', when: { comparable: { eq: false } }, label: 'the case does not say what the answer should say' },
  { then: 'saved', when: { known: { eq: true } }, label: 'the same was asked before' },
  { then: 'same-not-sent', when: { sameNotSent: { eq: true } }, label: 'the same was just not sent, because of the limit' },
] as const;

/** One look of the AI judge, as a flowchart. */
export function lookChart({ comparable, whyNot = rules[0].label, findSaved, askChart, orStop }: LookParts) {
  let known: Opinion | undefined;
  return flowChart<State>(
    'Look for a saved verdict',
    orStop(async (scope) => {
      scope.comparable = comparable;
      if (!comparable) return;
      const { opinion, sameNotSent } = await findSaved();
      known = opinion;
      scope.known = opinion !== undefined;
      scope.sameNotSent = sameNotSent;
    }),
    'look',
    { description: 'See whether the same was asked before. If another look is asking it right now, wait for that one' },
  )
    .addDeciderFunction('What is left to do?', (scope) => decide(scope, [{ ...rules[0], label: whyNot }, rules[1], rules[2]], { branch: 'ask', label: 'nobody asked this before' }), 'next', 'Ask the model only when nothing else settles it')
    .addFunctionBranch('nothing-to-compare', 'Say that it cannot tell', (scope) => void Object.assign(scope, { verdict: 'cannot tell', why: whyNot }), 'The case does not say what the answer should say, or footprint-eval does not know what the tools returned or were asked for, so there is nothing to compare with')
    .addFunctionBranch('saved', 'Take the saved verdict', (scope) => void Object.assign(scope, known), 'Use what was said the last time. That costs nothing')
    .addFunctionBranch('same-not-sent', 'Do not ask the same again', () => undefined, 'The same was just not sent because of the limit, so it is not sent now either')
    .addLazySubFlowChartBranch('ask', askChart, 'Ask the model', { outputMapper: ({ verdict, why }) => ({ verdict, why }) })
    .end()
    .build();
}
