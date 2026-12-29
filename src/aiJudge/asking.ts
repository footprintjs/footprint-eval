import { nativeOutputSchemaFor, type LLMRequest } from 'agentfootprint/providers';

import { askChart } from './askChart.js';
import type { Desk, Ticket } from './desk.js';
import type { OrStop } from './failure.js';
import { costOf, mostItCanCost, type OneCall } from '../money/index.js';
import { replyForm } from './words.js';

/** Puts together what is needed to ask the model. It is loaded only when there is something to ask, because it brings AgentFootprint with it. */
export function asking({ settings: { provider, model, price, maxTokens }, shelf, count }: Desk, { asked, about }: Ticket, money: OneCall, orStop: OrStop) {
  const request: LLMRequest = {
    model, maxTokens,
    systemPrompt: asked.instructions,
    messages: [{ role: 'user', content: asked.message }],
    ...(nativeOutputSchemaFor(provider, model) && { outputFormat: replyForm }),
  };
  return askChart({
    setAside: async () => {
      const mostDollars = mostItCanCost(request, maxTokens, price);
      return { mostDollars, fits: await money.setAside(mostDollars) };
    },
    send: async () => {
      count.calls++;
      let dollars: number | undefined;
      try {
        const reply = await provider.complete(request);
        dollars = costOf(reply, price);
        return { reply, dollars: dollars ?? 'no receipt' };
      } finally {
        // When it failed, nobody knows whether it was billed. Then the most it could have cost stays counted.
        money.close(dollars);
      }
    },
    save: (opinion, dollars) => shelf.keep(asked, opinion, { ...about, dollars }),
    orStop,
  });
}
