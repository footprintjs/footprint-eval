import { FlowChartExecutor } from 'footprintjs';
import { describe, expect, it } from 'vitest';

import type { Case } from '../expectation/index.js';
import type { RecordedEvent, SavedRun } from '../recording/index.js';
import { compareChart, type Changes } from './index.js';

const ask = (id: string, question = id): Case => ({ id, question, expect: { says: ['yes'] } });
const cases = [ask('a'), ask('b')];
const event = (value: unknown): RecordedEvent => ({ type: 'agentfootprint.x', payload: { value } });
/** A saved run whose record holds one value. The value differs from the answer, so a test can tell them apart. */
const run = (id: string, question: string, answer: string, value: unknown = 1, more: Partial<SavedRun> = {}): SavedRun => ({
  id, question, answer, ownWords: true, whole: true, failed: false, stoppedEarly: false, toolsUsed: [], recording: { events: [event(value)] }, ...more,
});
const other = [run('b1', 'b', 'yes, b'), run('b2', 'b', 'yes, b')];

async function compare(before: readonly SavedRun[], after: readonly SavedRun[], all = cases): Promise<Changes> {
  const executor = new FlowChartExecutor(compareChart(all, { runs: before, refused: [] }, { runs: after, refused: [] }));
  await executor.run();
  return (executor.getSnapshot().sharedState as { changes: Changes }).changes;
}
const twice = (question: string, answer: string, value?: unknown): SavedRun[] => [run(`${question}1`, question, answer, value), run(`${question}2`, question, answer, value)];

describe('what happened to a case', () => {
  it.each([
    ['yes', 'no', 'broke'],
    ['no', 'yes', 'fixed'],
    ['yes', 'yes', 'still right'],
    ['no', 'no', 'still wrong'],
  ])('%s -> %s: %s', async (old, now, change) => {
    const { cases: [a], counts } = await compare([...twice('a', old), ...other], [run('a3', 'a', now), other[0]!]);
    expect(a).toMatchObject({ change });
    expect(counts).toMatchObject({ [change]: change === 'still right' ? 2 : 1 });
  });

  it('cannot be told when a version was not tested or its cases contradict each other', async () => {
    expect((await compare([...twice('a', 'yes'), ...other], other)).cases[0]).toMatchObject({ change: 'cannot tell', after: 'not tested' });
    expect((await compare([...twice('a', 'yes').map((one) => ({ ...one, stoppedEarly: true })), ...other], [run('a3', 'a', 'no'), other[0]!])).cases[0]).toMatchObject({ change: 'cannot tell', before: 'not tested', after: 'wrong' });
    const opposite: Case = { id: 'c', question: 'a', expect: { neverSays: ['yes'] } };
    expect((await compare(twice('a', 'no'), [run('a3', 'a', 'no')], [ask('a'), opposite])).cases[0]).toMatchObject({ change: 'cannot tell', before: 'contradiction' });
  });
});

describe('which recordings are compared', () => {
  it('those with the result of their case first, in whatever order the files come', async () => {
    const old = [...twice('a', 'yes'), ...other];
    const now = [run('a3', 'a', 'yes', 'from a right run'), run('a4', 'a', 'no', 'from a wrong run'), run('a5', 'a', 'no', 'from another wrong run'), other[0]!];
    const expected = { change: 'broke', difference: { found: 'yes', after: '"from a wrong run"' } };
    expect((await compare(old, now)).cases[0]).toMatchObject(expected);
    expect((await compare([...old].reverse(), [...now].reverse())).cases[0]).toMatchObject(expected);
  });

  it('only whole ones: a file cut short is not a change', async () => {
    const { cases: [a] } = await compare([...twice('a', 'yes'), ...other], [run('a3', 'a', 'yes', 2, { whole: false }), other[0]!]);
    expect(a).toMatchObject({ change: 'cannot tell', difference: { found: 'unknown', why: 'the new version has no whole recording for this case' } });
    const half = [run('a1', 'a', 'yes'), run('a2', 'a', 'yes', 1, { whole: false })];
    expect((await compare([...half, ...other], [run('a3', 'a', 'no', 2), other[0]!])).cases[0]).toMatchObject({ difference: { found: 'unknown', why: expect.stringContaining('at least twice') } });
  });
});

it('looks for a shared cause among the broken cases only', async () => {
  const { sharedPlaces } = await compare([...twice('a', 'yes'), ...other], [run('a3', 'a', 'no', 2), run('b3', 'b', 'yes', 2)]);
  expect(sharedPlaces).toEqual([{ what: 'x value', seenIn: ['a'] }]);
});
