import { bag, isBag, type Bag } from './bag.js';
import { flowchartIn } from './outcome.js';
import type { Recording } from './types.js';

/** Which turn of its conversation a run says it is, and what that is worth. */
export interface Turn {
  /** Counted from 1. */
  readonly number: number;
  /**
   * AgentFootprint counts the messages that the agent still has, or the turns that its memory has stored. Neither is always the number of the turn.
   * `may be too low`: the memory does not store something in every turn. `says nothing`: the agent shortens long conversations while its honesty is not checked.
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

/** Nothing when the file does not say it. What a whole flowchart holds is yours, whatever its names are, and says nothing about a conversation. */
export function turnOf({ snapshot, events }: Recording): Turn | undefined {
  if (flowchartIn(events) !== undefined) return undefined;
  const state = bag(bag(snapshot)['sharedState']);
  const { turnNumber: number, honestyLayers } = state;
  if (typeof number !== 'number' || !Number.isInteger(number) || number < 1) return undefined;
  const start = events.find(({ type }) => type === 'agentfootprint.agent.run_configured')?.payload;
  const { window, memories: some } = bag(start);
  // The documents that an agent can search stand among them, and remember nothing of a conversation.
  const memories = Array.isArray(some) ? some.filter(isBag).filter(({ flavor }) => flavor !== 'rag') : [];
  const given = ({ id }: Bag): unknown => state[`memoryInjection_${String(id)}`];
  // Without the event at the start nobody knows how the agent was built.
  const mayBeShort = window !== undefined || start === undefined;
  // While honesty is checked, or nothing is shortened, this number is never below that of the turn before.
  // Otherwise no memory knows better: it stores no turn that crashed, and the agent can still be told what was asked there.
  const holds = honestyLayers !== undefined || !mayBeShort;
  const isKept = memories.length === 0 ? holds || number === 1 : holds && memories.some(storesEveryTurn);
  return {
    number,
    is: isKept ? 'true' : !holds && number > 1 ? 'says nothing' : 'may be too low',
    mayBeShort,
    wasReminded: !memories.every((one) => isNothing(given(one))),
  };
}
