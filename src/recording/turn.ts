import { bag, isBag, type Bag } from './bag.js';
import type { Recording } from './types.js';

/** Which turn of its conversation a run says it is, and what that is worth. */
export interface Turn {
  /** Counted from 1. */
  readonly number: number;
  /**
   * AgentFootprint counts the messages that the agent still has, or the turns that its memory has stored. Neither is always the number of the turn.
   * `may be too low`: the memory does not store something in every turn. `says nothing`: the agent shortens long conversations, and nothing else counted.
   */
  readonly is: 'true' | 'may be too low' | 'says nothing';
  /** The agent shortens long conversations, so something may be gone from what it still has. */
  readonly mayBeShort: boolean;
  /** A memory gave this run something from before. */
  readonly wasReminded: boolean;
}

const isNothing = (value: unknown): boolean => Array.isArray(value) && value.length === 0;
/** Only a memory of whole messages stores something in every turn. One of facts, of a summary or of your own may find nothing worth keeping. */
const storesEveryTurn = ({ type, strategy }: Bag): boolean => type === 'episodic' && strategy !== undefined && strategy !== 'extract';

/** Nothing when the file does not say it. */
export function turnOf({ snapshot, events }: Recording): Turn | undefined {
  const state = bag(bag(snapshot)['sharedState']);
  const { turnNumber: number, honestyLayers } = state;
  if (typeof number !== 'number' || !Number.isInteger(number) || number < 1) return undefined;
  const start = events.find(({ type }) => type === 'agentfootprint.agent.run_configured')?.payload;
  const { window, memories: some } = bag(start);
  const memories = Array.isArray(some) ? some.filter(isBag) : [];
  // Without the event at the start nobody knows how the agent was built.
  const mayBeShort = window !== undefined || start === undefined;
  // While honesty is checked, the number of the turn before is kept, and this one is never below it.
  const isKept = memories.some(storesEveryTurn) || (memories.length === 0 && (honestyLayers !== undefined || !mayBeShort || number === 1));
  return {
    number,
    is: isKept ? 'true' : mayBeShort && number > 1 ? 'says nothing' : 'may be too low',
    mayBeShort,
    wasReminded: !memories.every(({ id }) => isNothing(state[`memoryInjection_${String(id)}`])),
  };
}
