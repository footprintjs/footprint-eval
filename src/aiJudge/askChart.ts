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
  return flowChart<AskState>('Set aside the most it can cost', parts.orStop(async (scope) => void Object.assign(scope, await parts.setAside())), 'set-aside')
    // A missing fact never spends money: asking needs a rule of its own.
    .addDeciderFunction('Does it fit into the limit?', (scope) => decide(scope, [{ then: 'send', when: { fits: { eq: true } }, label: 'it cannot pass the limit' }], { branch: 'too-much', label: 'it could pass the limit' }), 'limit')
    .addFunctionBranch('too-much', 'Do not ask', () => undefined)
    .addSubFlowChartBranch('send', sendChart(parts), 'Send it', { outputMapper: ({ verdict, why }) => ({ verdict, why }) })
    .end()
    .build();
}

/** Sends the question, reads the reply, and saves the verdict. Only a finished verdict is saved. */
function sendChart({ send, save, orStop }: AskParts) {
  let reply: LLMResponse;
  return flowChart<SendState>(
    'Send the question',
    orStop(async (scope) => {
      const sent = await send();
      reply = sent.reply;
      scope.dollars = sent.dollars;
    }),
    'call',
  )
    .addFunction('Read the reply', orStop((scope) => void Object.assign(scope, readReply(reply))), 'read')
    .addFunction('Save the verdict', orStop(({ verdict, why, dollars }) => save({ verdict, why }, dollars)), 'save')
    .build();
}
