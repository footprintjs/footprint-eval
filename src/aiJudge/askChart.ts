import type { LLMResponse } from 'agentfootprint/providers';
import { decide, flowChart } from 'footprintjs';

import type { Opinion } from '../strategy/index.js';
import type { OrStop } from './failure.js';
import { readReply } from './reply.js';

export interface AskParts {
  /** Sets the most the call can cost aside, and says whether the limit allows it. */
  readonly setAside: () => Promise<{ readonly mostDollars: number; readonly fits: boolean }>;
  readonly send: () => Promise<{ readonly reply: LLMResponse; readonly dollars: number | 'no receipt' }>;
  readonly save: (opinion: Opinion, dollars: number | 'no receipt') => void;
  readonly orStop: OrStop;
}

export interface AskState extends Partial<Record<keyof Opinion, unknown>> {
  mostDollars: number;
  fits: boolean;
}
interface SendState {
  dollars: number | 'no receipt';
  verdict: Opinion['verdict'];
  why: string;
}

/** Asks the model, but only when the call fits into the limit. */
export function askChart(parts: AskParts) {
  return flowChart<AskState>('Set aside the most it can cost', parts.orStop(async (scope) => void Object.assign(scope, await parts.setAside())), 'set-aside', { description: 'Reserve the most this call can cost, before anything is sent' })
    // A missing fact never spends money: asking needs a rule of its own.
    .addDeciderFunction('Does it fit into the limit?', (scope) => decide(scope, [{ then: 'send', when: { fits: { eq: true } }, label: 'it cannot pass the limit' }], { branch: 'too-much', label: 'it could pass the limit' }), 'limit', 'The model is asked only when the call cannot pass your limit')
    .addFunctionBranch('too-much', 'Do not ask', () => undefined, 'The call could pass your limit, so nothing is sent')
    .addSubFlowChartBranch('send', sendChart(parts), 'Send it', { outputMapper: ({ verdict, why }) => ({ verdict, why }) })
    .end()
    .build();
}

/** Sends the question, reads the reply, and saves the verdict. Only a finished verdict is saved. */
export function sendChart({ send, save, orStop }: AskParts) {
  let reply: LLMResponse;
  return flowChart<SendState>(
    'Send the question',
    orStop(async (scope) => {
      const sent = await send();
      reply = sent.reply;
      scope.dollars = sent.dollars;
    }),
    'call',
    { description: 'Ask the model, and count what the call cost' },
  )
    .addFunction('Read the reply', orStop((scope) => void Object.assign(scope, readReply(reply))), 'read', 'Only a finished verdict counts. Anything else is an error, and never good')
    .addFunction('Save the verdict', orStop(({ verdict, why, dollars }) => save({ verdict, why }, dollars)), 'save', 'Keep it, so that the same question is not paid for twice')
    .build();
}
