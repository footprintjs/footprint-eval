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

/** `right` good runs of question a, then `wrong` bad ones. The record says which kind it is. */
const mixed = (side: string, right: number, wrong: number): SavedRun[] =>
  Array.from({ length: right + wrong }, (_, i) => run(`${side}${String(i)}`, 'a', i < right ? 'yes' : 'no', i < right ? 'good' : 'bad'));

describe('a version that is not always right', () => {
  it.each([
    [[5, 0], [0, 5], 'broke', false],
    [[5, 0], [4, 1], 'broke', true],
    [[5, 0], [0, 1], 'broke', true],
    [[4, 1], [1, 4], 'broke', true],
    [[10, 0], [4, 6], 'broke', false],
    [[4, 1], [1, 0], 'fixed', true],
    [[0, 5], [5, 0], 'fixed', false],
    [[4, 1], [5, 0], 'fixed', true],
    [[2, 0], [5, 0], 'still right', undefined],
    [[4, 1], [4, 1], 'still wrong', undefined],
    [[2, 2], [1, 1], 'still wrong', undefined],
    [[0, 3], [0, 1], 'still wrong', undefined],
  ] as const)('%j (right, wrong) and then %j: %s, may be chance: %s', async (old, now, change, chance) => {
    const { cases: [a] } = await compare([...mixed('old', old[0], old[1]), ...other], [...mixed('new', now[0], now[1]), other[0]!]);
    expect(a).toMatchObject({ change, runs: { before: { right: old[0], wrong: old[1], notTested: 0 }, after: { right: now[0], wrong: now[1], notTested: 0 } } });
    expect(a?.mayBeChance).toBe(chance);
  });

  it('counts a run that shows nothing as neither right nor wrong', async () => {
    const now = [...mixed('new', 0, 5), run('new9', 'a', 'yes', 1, { stoppedEarly: true })];
    expect((await compare([...mixed('old', 5, 0), ...other], [...now, other[0]!])).cases[0]).toMatchObject({ change: 'broke', mayBeChance: false, runs: { after: { right: 0, wrong: 5, notTested: 1 } } });
    const nothing = (id: string) => run(id, 'a', 'yes', 1, { stoppedEarly: true });
    expect((await compare([...mixed('old', 4, 1), ...other], [...mixed('new', 4, 1), nothing('new9'), other[0]!])).cases[0]).toMatchObject({ change: 'still wrong' });
    expect((await compare([...mixed('old', 4, 1), nothing('old9'), ...other], [...mixed('new', 4, 1), other[0]!])).cases[0]).toMatchObject({ change: 'still wrong' });
  });

  it('is compared with a wrong new run when it broke, and with a right one when it was fixed', async () => {
    const difference = async (old: SavedRun[], now: SavedRun[]) => (await compare([...old, ...other], [...now, other[0]!])).cases[0]?.difference;
    expect(await difference(mixed('old', 5, 0), mixed('new', 4, 1))).toMatchObject({ found: 'yes', before: '"good"', after: '"bad"' });
    expect(await difference(mixed('old', 0, 5), mixed('new', 1, 4))).toMatchObject({ found: 'yes', before: '"bad"', after: '"good"' });
  });
});

describe('which recordings are compared', () => {
  it('the same ones in whatever order the files come', async () => {
    const old = [...twice('a', 'yes'), ...other];
    const now = [run('a3', 'a', 'yes', 'from a right run'), run('a4', 'a', 'no', 'from a wrong run'), run('a5', 'a', 'no', 'from another wrong run'), other[0]!];
    const expected = { change: 'broke', difference: { found: 'yes', after: '"from a wrong run"' } };
    expect((await compare(old, now)).cases[0]).toMatchObject(expected);
    expect((await compare([...old].reverse(), [...now].reverse())).cases[0]).toMatchObject(expected);
  });

  it('a whole one, even when the result of the case comes from a file cut short', async () => {
    const { cases: [a] } = await compare([...twice('a', 'yes'), ...other], [run('a3', 'a', 'yes', 2), run('a4', 'a', 'yes', 1, { whole: false }), other[0]!]);
    expect(a).toMatchObject({ change: 'cannot tell', after: 'not tested', difference: { found: 'yes', after: '2' } });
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

it('never calls the answer itself a shared cause: every broken case has another answer', async () => {
  const says = (one: SavedRun): SavedRun => ({ ...one, recording: { events: [{ type: 'agentfootprint.agent.turn_end', payload: { finalContent: one.answer } }] } });
  const { cases: all, sharedPlaces } = await compare([...twice('a', 'yes, a'), ...twice('b', 'yes, b')].map(says), [run('a3', 'a', 'no, a'), run('b3', 'b', 'no, b')].map(says));
  expect(all).toMatchObject([{ change: 'broke', difference: { found: 'yes', event: 'agent.turn_end' } }, { change: 'broke', difference: { found: 'yes', event: 'agent.turn_end' } }]);
  expect(sharedPlaces).toEqual([]);
});
