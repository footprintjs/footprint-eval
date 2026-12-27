import type { LLMProvider } from 'agentfootprint/providers';

import type { Strategy } from '../strategy/index.js';

/** One thing an AI is asked about an answer, in your own words. It becomes a column. */
export interface JudgeColumn {
  readonly name: string;
  /** The question the judge has to decide, such as "Is the answer polite?". */
  readonly asks: string;
  readonly good: string;
  readonly bad: string;
  /** When neither can be said. Without it, the judge says so whenever the question and the answer do not show enough. */
  readonly cannotTell?: string;
  /** Show the judge what the case expects (`says` and `neverSays`) too. Otherwise it does not know the right answer. */
  readonly seesExpected?: boolean;
}

/** Dollars per million tokens, as providers write their prices. */
export interface Price {
  readonly input: number;
  readonly output: number;
}

export interface JudgeSettings {
  /** AgentFootprint's connection to a model, such as `anthropic()`. It brings the key. */
  readonly provider: LLMProvider;
  /** Better not the model that wrote the answers. */
  readonly model: string;
  /** What the provider asks for that model. The limit is counted with it, so a wrong price makes a wrong limit. */
  readonly price: Price;
  /** The most this judge may spend, in dollars, over all its columns and until your program ends. */
  readonly limit: number;
  /** A folder. Every verdict becomes one file in it, and is never paid for again. The files hold the questions and answers. */
  readonly savedIn: string;
  /** The longest reply, thinking included, 4,000 tokens unless you say otherwise. A reply that is cut off gives no verdict. */
  readonly maxTokens?: number;
}

export interface Spent {
  /** By the provider's own receipts. A call without a receipt counts with the most it could have cost. */
  readonly dollars: number;
  readonly calls: number;
  /** Looks that cost nothing, because the same had been asked before. */
  readonly alreadyKnown: number;
  /** Looks that were not sent, because they could have passed the limit. */
  readonly notAsked: number;
}

/** Makes a strategy out of a column. All of them share one limit. */
export interface AiJudge {
  (column: JudgeColumn): Strategy;
  readonly spent: () => Spent;
}
