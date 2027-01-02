import { recorded } from '../oneTurn/index.js';
import { TALK_FORMAT, type TalkFile } from '../recording/index.js';
import type { AgentToAsk } from './types.js';

/** What came of one run. Without a `file` nothing of it could be saved. */
export interface Answered {
  readonly file?: unknown;
  /** Did the agent throw? `error` is what. */
  readonly hasFailed: boolean;
  readonly error?: unknown;
}

/**
 * Asks an agent the last of these questions, after the others in the same conversation. It ends early when the agent gives no answer on the way.
 * Every run has a conversation of its own, so a memory that several agents share gives nobody the questions of another run.
 */
export async function askAgent(agent: AgentToAsk, asks: readonly string[]): Promise<Answered> {
  const identity = { conversationId: `run-${crypto.randomUUID()}` };
  const turns: unknown[] = [];
  let [hasFailed, error]: [boolean, unknown] = [false, undefined];
  for (const [at, question] of asks.entries()) {
    const turn = await recorded(agent, () => (at === 0 ? agent.run({ message: question, identity }) : agent.followUp!(question)));
    if (turn.file !== undefined) turns.push(turn.file);
    if ('answer' in turn) continue;
    [hasFailed, error] = ['error' in turn, turn.error];
    if (turn.file === undefined) return { hasFailed, error };
    break;
  }
  const talk: TalkFile = { format: TALK_FORMAT, asks, turns };
  return { file: asks.length === 1 ? turns[0] : talk, hasFailed, ...(hasFailed && { error }) };
}
