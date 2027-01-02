import type { Recording } from './types.js';
import { workersIn } from './workers.js';

const isMemory = (key: string): boolean => key.startsWith('memoryInjection_');

/**
 * Does an agent inside a whole flowchart remember more turns than this run has? Then something was asked before in the same conversation.
 * Agents that share a memory count each other's turns too, and so does one that goes round in a loop. Those are of this run.
 */
export function remembersMore(recording: Recording): boolean {
  const visits = [...workersIn(recording)].sort((a, b) => a.visit - b.visit).map(({ state }) => ({ turn: state['turnNumber'], memories: Object.keys(state).filter(isMemory) }));
  return visits.some(({ turn, memories }, at) => {
    const mine = visits.slice(0, at).filter((earlier) => earlier.memories.some((one) => memories.includes(one)));
    return typeof turn === 'number' && turn - 1 > mine.length;
  });
}
