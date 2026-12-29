import { admitPayer, costOf, mostItCanCost, oneCallOn, purseWith, type Payment } from '../money/index.js';
import { InvalidTalkError } from './talk.js';
import type { Person } from './types.js';
import { instructionsOf, messageOf, readNext, replyForm, type Role } from './words.js';

export interface PretendedUserSettings extends Role {
  /** AgentFootprint's connection to a model, such as `anthropic()`. It brings the key. */
  readonly provider: Payment['provider'];
  readonly model: string;
  /** What the provider asks for that model. The limit is counted with it, so a wrong price makes a wrong limit. */
  readonly price: Payment['price'];
  /** The most this person may spend, in dollars, over all its talks and until your program ends. What your agent spends is not in it. */
  readonly limit: number;
  /** The longest reply, thinking included, 4,000 tokens unless you say otherwise. */
  readonly maxTokens?: number;
}

/** A person played by a model, with what it has cost so far. */
export interface PretendedUser extends Person {
  readonly spent: () => { readonly dollars: number; readonly calls: number };
}

const known: readonly string[] = ['provider', 'model', 'price', 'limit', 'maxTokens', 'wants', 'knows'];
const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';

/**
 * A person played by an AI: it wants something, and asks until it has it or gives up. It calls the model you give it, with your key and at your cost, and never sends a call that could pass the limit.
 * It says something else every time. So look at what your agent answered, and use `script` where the same has to come back.
 */
export function pretendedUser(given: PretendedUserSettings): PretendedUser {
  if (typeof given !== 'object' || given === null) throw new InvalidTalkError('a pretended user needs its settings');
  const strange = Object.keys(given).filter((key) => !known.includes(key));
  if (strange.length > 0) throw new InvalidTalkError(`the pretended user has "${strange.join('", "')}", which means nothing here. It can have: ${known.join(', ')}`);
  if (!isText(given.wants)) throw new InvalidTalkError('wants says what the person wants from the agent, in words');
  if (given.knows !== undefined && !isText(given.knows)) throw new InvalidTalkError('knows says what the person knows, in words');
  const { provider, model, price, limit, maxTokens } = admitPayer(given, { name: 'this person', does: 'plays the person' }, InvalidTalkError);
  const [purse, systemPrompt] = [purseWith(limit), instructionsOf(given)];
  let calls = 0;
  return {
    next: async (said) => {
      const { nativeOutputSchemaFor } = await import('agentfootprint/providers');
      const request = { model, maxTokens, systemPrompt, messages: [{ role: 'user' as const, content: messageOf(said) }], ...(nativeOutputSchemaFor(provider, model) && { outputFormat: replyForm }) };
      const money = oneCallOn(purse);
      if (!(await money.setAside(mostItCanCost(request, maxTokens, price)))) throw new Error(`the pretended user was not asked, because this call could have passed the limit of ${String(limit)} dollars`);
      try {
        calls++;
        const reply = await provider.complete(request);
        money.close(costOf(reply, price));
        return readNext(reply, said.length === 0);
      } finally {
        // When it failed, nobody knows whether it was billed. Then the most it could have cost stays counted.
        money.close();
      }
    },
    spent: () => ({ dollars: purse.spent(), calls }),
  };
}
