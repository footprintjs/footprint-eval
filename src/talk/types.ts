import type { Earlier } from '../recording/index.js';

/** What a person does next: says something, or ends the talk. */
export type Next = { readonly says: string } | { readonly ends: 'said all' | 'got it' | 'gave up'; readonly why?: string };

/** Whoever talks to the agent. `script` and `pretendedUser` make one, and you can write your own. */
export interface Person {
  /** `said` is everything so far. The answers are what a person would get to read. */
  readonly next: (said: readonly Earlier[]) => Next | Promise<Next>;
}

/** An agent of AgentFootprint. `followUp` goes on with the conversation. */
export interface TalkingAgent {
  run(input: { message: string; identity?: { conversationId: string } }): Promise<unknown>;
  followUp(message: string): Promise<unknown>;
}

/**
 * Why a talk is over. `said all`, `got it` and `gave up` say what the person thinks, and that is no verdict. `too long`: `atMost` was reached.
 * `no answer`: the agent failed, or waits for something. `person failed`: the person could not go on, for example because of its limit in dollars.
 */
export type Ending = 'said all' | 'got it' | 'gave up' | 'too long' | 'no answer' | 'person failed';

/** One whole talk. */
export interface Talk {
  /** One saved recording for every turn, for `evaluate` and `casesFrom`. */
  readonly runs: readonly unknown[];
  readonly said: readonly Earlier[];
  readonly ended: Ending;
  readonly why?: string;
  /** The talk, step by step, told from the record of its own flowchart. */
  readonly steps: readonly string[];
}
