import type { LLMProvider } from 'agentfootprint/providers';

import type { JudgeColumn } from '../criteria/index.js';
import type { Strategy } from '../strategy/index.js';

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
  /** A folder. Every verdict becomes one file in it, and is never paid for again. The files hold everything that was sent: the questions, the answers, and for a column that sees them also what the case expects and what the tools returned. */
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
