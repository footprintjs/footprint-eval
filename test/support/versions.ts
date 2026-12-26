/** Saved runs of two versions, written by hand. */
import { FlowChartExecutor } from 'footprintjs';

import { compareChart, type Changes } from '../../src/compare/index.js';
import type { Case } from '../../src/expectation/index.js';
import type { RecordedEvent, SavedRun } from '../../src/recording/index.js';

export const ask = (id: string, question = id): Case => ({ id, question, expect: { says: ['yes'] } });
export const cases = [ask('a'), ask('b')];
export const event = (value: unknown): RecordedEvent => ({ type: 'agentfootprint.x', payload: { value } });
/** A saved run whose record holds one value. The value differs from the answer, so a test can tell them apart. */
export const run = (id: string, question: string, answer: string, value: unknown = 1, more: Partial<SavedRun> = {}): SavedRun => ({
  id, question, answer, ownWords: true, whole: true, failed: false, stoppedEarly: false, toolsUsed: [], recording: { events: [event(value)] }, ...more,
});
export const other = [run('b1', 'b', 'yes, b'), run('b2', 'b', 'yes, b')];

export async function compare(before: readonly SavedRun[], after: readonly SavedRun[], all = cases): Promise<Changes> {
  const executor = new FlowChartExecutor(compareChart(all, { runs: before, refused: [] }, { runs: after, refused: [] }));
  await executor.run();
  return (executor.getSnapshot().sharedState as { changes: Changes }).changes;
}
export const twice = (question: string, answer: string, value?: unknown): SavedRun[] => [run(`${question}1`, question, answer, value), run(`${question}2`, question, answer, value)];

/** `right` good runs of question a, then `wrong` bad ones. The record says which kind it is. */
export const mixed = (side: string, right: number, wrong: number): SavedRun[] =>
  Array.from({ length: right + wrong }, (_, i) => run(`${side}${String(i)}`, 'a', i < right ? 'yes' : 'no', i < right ? 'good' : 'bad'));
