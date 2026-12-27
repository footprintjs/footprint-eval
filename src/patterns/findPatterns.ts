import { readAll, type Refused } from '../recording/index.js';
import type { Found } from './chart.js';

/** What keeps coming back in a pile of saved runs. It counts and does not judge: a usual way can be wrong, and an unusual one right. */
export interface Patterns extends Readonly<Omit<Found, 'looked' | 'cutOff' | 'hidden'>> {
  /** How many runs were looked at. */
  readonly runs: number;
  /** Runs that were set aside because their recording was cut off. */
  readonly cutOff: readonly string[];
  /** Runs that were set aside because the agent was built with `redact`, which hides every question and every name of a tool. */
  readonly hidden: readonly string[];
  /** Files that could not be read, by their place in the list. */
  readonly refused: readonly Refused[];
}

/** Finds the ways your agent takes, the runs that left the usual one, and how each tool was used. It needs no known answers, no AI and no key. */
export async function findPatterns(runs: readonly unknown[]): Promise<Patterns> {
  const read = readAll(runs);
  // Loaded only now, so that opening this door loads nothing big.
  const [{ patternsChart }, { runChart }] = await Promise.all([import('./chart.js'), import('../running/index.js')]);
  const { state: { looked, cutOff, hidden, ways, questions, unusual, tools } } = await runChart<Found>(patternsChart(read.runs));
  return { runs: looked, ways, questions, unusual, tools, cutOff, hidden, refused: read.refused };
}
