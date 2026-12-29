import type { SavedRun } from '../recording/index.js';

/** Paid work that a recording mentions without a step for it. */
export interface Unseen {
  /** Calls of a model that certainly happened. */
  readonly calls: number;
  /** Why the tokens and the cost of the run are not known. */
  readonly why: readonly string[];
}

const bagOf = (value: unknown): Readonly<Record<string, unknown>> => (typeof value === 'object' && value !== null ? (value as Readonly<Record<string, unknown>>) : {});
const listOf = (value: unknown): readonly Readonly<Record<string, unknown>>[] => (Array.isArray(value) ? value.map(bagOf) : []);

/**
 * AgentFootprint can shorten a long conversation with an extra model call. It keeps the tokens of that call in the state of the run and not among its steps, and does not say which model it was.
 * It can also draw facts out of a conversation for a memory. That may ask a model or follow fixed rules, and the recording does not say which.
 */
export function unseenIn({ recording }: SavedRun): Unseen {
  const snapshot = bagOf(recording.snapshot);
  const calls = listOf(bagOf(snapshot['sharedState'])['compactions']).filter(({ summarizerTokens }) => summarizerTokens !== undefined).length;
  const memories = listOf(Object.values(bagOf(snapshot['subflowResults']))).flatMap(({ treeContext }) => listOf(bagOf(treeContext)['history']));
  const isDrawn = memories.some(({ stageId }) => typeof stageId === 'string' && /(^|\/)sf-memory-write-[^/]+\/extract-(facts|beats)$/.test(stageId));
  return { calls, why: [...(calls > 0 ? ['a summary of the conversation was written, and its tokens are not among the steps'] : []), ...(isDrawn ? ['facts were drawn out for a memory, and it is not recorded whether a model was paid for that'] : [])] };
}
