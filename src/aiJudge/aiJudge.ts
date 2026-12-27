import { nativeOutputSchemaFor, type LLMRequest, type LLMResponse } from 'agentfootprint/providers';

import type { Look, Opinion } from '../strategy/index.js';
import { admitColumn, admitSettings } from './admit.js';
import { costOf, mostItCanCost, purseWith } from './money.js';
import { readReply } from './reply.js';
import { nameOf, shelfIn, type About, type Asked } from './shelf.js';
import type { AiJudge, JudgeSettings } from './types.js';
import { instructionsOf, messageOf, replyForm } from './words.js';

/**
 * An AI that judges answers, for the `strategies` of `evaluate` and `compareVersions`. It calls the model you give it, with your key and at your cost.
 * It asks one thing per call, never sends a call that could pass the limit, and keeps every verdict.
 */
export function aiJudge(settings: JudgeSettings): AiJudge {
  const { provider, model, price, limit, savedIn, maxTokens } = admitSettings(settings);
  const purse = purseWith(limit);
  const shelf = shelfIn(savedIn);
  const underWay = new Map<string, Promise<Opinion | undefined>>();
  let [calls, alreadyKnown, notAsked] = [0, 0, 0];

  /** Gives back nothing when the call could pass the limit, and was not sent. */
  const askModel = async (asked: Asked, about: About): Promise<Opinion | undefined> => {
    const request: LLMRequest = {
      model, maxTokens,
      systemPrompt: asked.instructions,
      messages: [{ role: 'user', content: asked.message }],
      ...(nativeOutputSchemaFor(provider, model) && { outputFormat: replyForm }),
    };
    const close = await purse.take(mostItCanCost(request, maxTokens, price));
    if (close === undefined) return undefined;
    calls++;
    let dollars: number | undefined;
    let reply: LLMResponse;
    try {
      reply = await provider.complete(request);
      dollars = costOf(reply, price);
    } finally {
      // When it failed, nobody knows whether it was billed. Then the most it could have cost stays counted.
      close(dollars);
    }
    const opinion = readReply(reply);
    shelf.keep(asked, opinion, { ...about, dollars: dollars ?? 'no receipt' });
    return opinion;
  };

  /** The same question while its first call is still out waits for that one, instead of paying twice. */
  const opinionOn = async (asked: Asked, about: About): Promise<Opinion> => {
    const name = nameOf(asked);
    const out = underWay.get(name);
    const known = out === undefined ? shelf.find(asked) : await out;
    if (known !== undefined) {
      alreadyKnown++;
      return known;
    }
    if (out === undefined) {
      const going = askModel(asked, about).finally(() => underWay.delete(name));
      underWay.set(name, going);
      const opinion = await going;
      if (opinion !== undefined) return opinion;
    }
    notAsked++;
    // An error and no opinion, so that the report says it, and nobody takes it for something the model said.
    throw new Error(`not asked, because this call could have passed the limit of ${String(limit)} dollars`);
  };

  const judge = (given: Parameters<AiJudge>[0]) => {
    const column = admitColumn(given);
    const instructions = instructionsOf(column);
    return {
      name: column.name,
      judge: async ({ question, answer, expect }: Look): Promise<Opinion> => {
        if (column.seesExpected && !expect.says?.length && !expect.neverSays?.length) return { verdict: 'cannot tell', why: 'the case does not say what the answer should say' };
        return opinionOn({ provider: provider.name, model, instructions, message: messageOf({ question, answer, expect }, column.seesExpected) }, { column: column.name, question, answer });
      },
    };
  };
  return Object.assign(judge, { spent: () => ({ dollars: purse.spent(), calls, alreadyKnown, notAsked }) });
}
