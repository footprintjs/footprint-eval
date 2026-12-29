import { decide, flowChart } from 'footprintjs';

import type { Earlier } from '../recording/index.js';
import type { Ending, Next } from './types.js';

export interface TalkParts {
  readonly atMost: number;
  readonly next: (said: readonly Earlier[]) => Next | Promise<Next>;
  /** Asks the agent and saves the run. Without an answer it says why. */
  readonly answerTo: (question: string) => Promise<{ readonly answer: string } | { readonly whyNot: string }>;
}

/** What the talk ends with. */
export interface TalkState {
  said: readonly Earlier[];
  question: string;
  goesOn: boolean;
  ended: Ending;
  why: string;
}

/** A talk between a person and an agent, as a flowchart that goes round once for every turn. */
export function talkChart({ atMost, next, answerTo }: TalkParts) {
  const end = (scope: TalkState, ended: Ending, why?: string): void => void Object.assign(scope, { goesOn: false, ended, ...(why !== undefined && { why }) });
  return flowChart<TalkState>('Begin', (scope) => { scope.said = []; scope.goesOn = true; }, 'begin', { description: 'Nothing has been said yet' })
    .addFunction(
      'The person speaks',
      async (scope) => {
        if (!scope.goesOn) return;
        const said = scope.said.map((one) => ({ ...one }));
        // Before anybody is asked, because the next words could cost money and would reach nobody.
        if (said.length >= atMost) return end(scope, 'too long', `${String(atMost)} turns were the most it could take`);
        try {
          const now = await next(said);
          if ('ends' in now) return end(scope, now.ends, now.why);
          if (typeof now.says !== 'string' || now.says.trim() === '') throw new Error('the person said nothing');
          scope.question = now.says;
        } catch (error) {
          end(scope, 'person failed', error instanceof Error ? error.message : String(error));
        }
      },
      'person',
      'Says something, or ends the talk. After the last turn that is allowed, nobody is asked any more',
    )
    // A missing fact never goes on: it needs a rule of its own.
    .addDeciderFunction('Does the talk go on?', (scope) => decide(scope, [{ then: 'agent', when: { goesOn: { eq: true } }, label: 'the person said something' }], { branch: 'stop', label: 'the talk is over' }), 'goes-on', 'It goes on only when the person said something')
    .addFunctionBranch(
      'agent',
      'The agent answers',
      async (scope) => {
        const { question } = scope;
        const now = await answerTo(question);
        scope.said = [...scope.said, { question, ...('answer' in now && { answer: now.answer }) }];
        if ('whyNot' in now) end(scope, 'no answer', now.whyNot);
      },
      'In the same conversation. The run is saved like any other',
    )
    .addFunctionBranch('stop', 'Stop', (scope) => scope.$break('the talk is over'), 'Every run is kept, however it ended')
    .end()
    .loopTo('person')
    .build();
}
