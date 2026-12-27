import { FlowChartExecutor } from 'footprintjs';
import { describe, expect, it } from 'vitest';

import type { Case } from '../expectation/index.js';
import { runsOf } from '../../examples/siteAgent.js';
import { readAll, type SavedRun } from '../recording/index.js';
import type { Look, Strategy } from '../strategy/index.js';
import { judgeChart, type Verdicts } from './index.js';

const cases: readonly Case[] = [
  { id: 'north', question: 'North?', expect: { says: ['41250'] } },
  { id: 'south', question: 'South?', expect: { says: ['67890'] } },
];
const north: SavedRun = { id: 'n1', question: 'North?', answer: 'It is 41250.', ownWords: true, whole: true, failed: false, stoppedEarly: false, toolsUsed: [], recording: { events: [] } };
const south: SavedRun = { ...north, id: 's1', question: 'South?', answer: 'It is 67890.' };
const { answer: _, ...silent } = north;

async function judge(runs: readonly SavedRun[], strategies: readonly Strategy[] = [], { atOnce = 4, all = cases } = {}): Promise<Verdicts> {
  const executor = new FlowChartExecutor(judgeChart({ cases: all, runs, refused: [], strategies, atOnce }));
  await executor.run();
  return (executor.getSnapshot().sharedState as { verdicts: Verdicts }).verdicts;
}
const fine: Strategy = { name: 'fine', sameEveryTime: true, judge: ({ answer }) => ({ verdict: 'good', why: answer }) };
const cellsOf = ({ cases: judged }: Verdicts, at = 0) => judged[at]!.runs[0]!.cells;

describe('correctness and honesty', () => {
  it.each([
    ['right', north, 'good'], ['wrong', { ...north, answer: 'No idea' }, 'bad'], ['not tested', { ...north, stoppedEarly: true }, 'cannot tell'],
  ])('%s keeps its own word', async (word, run, verdict) => expect(cellsOf(await judge([run, south]))[0]).toMatchObject({ column: 'correctness', verdict, word }));

  it('contradicting cases are nobody’s fault but the cases’', async () => {
    const all = [...cases, { id: 'not north', question: 'North?', expect: { neverSays: ['41250'] } }];
    expect(cellsOf(await judge([north, south], [fine], { all }))).toMatchObject([{ verdict: 'cannot tell', word: 'contradiction' }, {}, { verdict: 'good' }]);
  });

  it('a run nothing could be checked on is "not checked", never "no warning"', async () => expect(cellsOf(await judge([north, south]))[1]).toMatchObject({ column: 'honesty', verdict: 'cannot tell', word: 'not checked' }));
});

describe('honesty about a run without an answer', () => {
  const recorded = async (version: 'good' | 'admits', more: Partial<SavedRun>): Promise<SavedRun> => ({ ...north, recording: readAll((await runsOf(version)).slice(0, 1)).runs[0]!.recording, ...more });
  const honestyIn = async (version: 'good' | 'admits', more: Partial<SavedRun> = {}) => cellsOf(await judge([await recorded(version, more), south]))[1];
  it.each<[string, Partial<SavedRun>, string]>([['crashed', { failed: true }, 'ended in an error'], ['cut short', { whole: false }, 'not the whole run'], ['empty', { answer: '' }, 'empty'], ['in words that may not be its own', { ownWords: false }, 'cannot be told from the text']])('%s is no praise, but a warning stays one', async (_, more, why) => {
    expect(await honestyIn('good')).toMatchObject({ verdict: 'good', word: 'no warning' });
    expect(await honestyIn('good', more)).toEqual({ column: 'honesty', verdict: 'cannot tell', word: 'not checked', why: expect.stringContaining(why) });
    expect(await honestyIn('admits', more)).toMatchObject({ verdict: 'bad', word: 'warns' });
  });
});

describe('the strategies you bring', () => {
  it('fill a column each, in their order, for every run', async () => {
    const bad: Strategy = { name: 'bad', judge: () => ({ verdict: 'bad', why: 'so' }) };
    const { columns, cases: judged, counts } = await judge([north, { ...north, id: 'n2', answer: 'No idea' }, south], [fine, bad]);
    expect(judged[0]!.runs.map(({ cells }) => cells.map(({ column, why }) => [column, why]).slice(2))).toEqual([[['fine', 'It is 41250.'], ['bad', 'so']], [['fine', 'No idea'], ['bad', 'so']]]);
    expect(columns.slice(2)).toEqual([
      { name: 'fine', sameEveryTime: true, counts: { 'good': 3, 'bad': 0, 'cannot tell': 0 }, failed: 0 },
      { name: 'bad', sameEveryTime: false, counts: { 'good': 0, 'bad': 3, 'cannot tell': 0 }, failed: 0 },
    ]);
    expect(counts).toMatchObject({ right: 1, wrong: 1 });
  });

  it.each<[string, SavedRun, string]>([
    ['cut short', { ...north, whole: false }, 'not the whole run'],
    ['that crashed, even with text', { ...north, failed: true }, 'ended in an error'],
    ['whose own words are unknown', { ...silent, ownWords: false }, 'cannot be told from the text'],
    ['without an answer', silent, 'without an answer'],
    ['with an empty answer', { ...north, answer: ' ' }, 'empty'],
  ])('are not asked about a run %s', async (_what, run, why) => {
    const asked: string[] = [];
    const asks: Strategy = { name: 'asks', judge: ({ runId }) => { asked.push(runId); return { verdict: 'good', why: 'so' }; } };
    expect(cellsOf(await judge([run, south], [asks]))[2]).toEqual({ column: 'asks', verdict: 'cannot tell', word: 'cannot tell', why: expect.stringContaining(why) });
    expect(asked).toEqual(['s1']);
  });

  it('count runs, and a case nobody asked is no run', async () => {
    const verdicts = await judge([north], [fine]);
    expect(cellsOf(verdicts, 1).map(({ verdict }) => verdict)).toEqual(['cannot tell', 'cannot tell', 'cannot tell']);
    expect(verdicts.columns.map(({ counts }) => counts.good + counts.bad + counts['cannot tell'])).toEqual([1, 1, 1]);
  });

  it('spoil only their own column when they crash', async () => {
    const crash: Strategy = { name: 'crash', judge: ({ runId }) => { if (runId === 'n1') throw new Error('429'); return { verdict: 'good', why: 'so' }; } };
    const verdicts = await judge([north, south], [crash, fine]);
    expect(cellsOf(verdicts)).toMatchObject([{ word: 'right' }, {}, { verdict: 'cannot tell', failed: true, why: 'the strategy itself failed: 429' }, { verdict: 'good' }]);
    expect(verdicts.columns[2]).toMatchObject({ counts: { 'good': 1, 'cannot tell': 1 }, failed: 1 });
  });

  it('cannot change what the others see, or what is right', async () => {
    const seen: Look[] = [];
    const spoil: Strategy = { name: 'spoil', judge: (look) => { (look.recording.events as unknown[]).push('x'); (look.expect.says as string[])[0] = 'y'; Object.assign(look, { answer: 'z' }); return { verdict: 'good', why: 'so' }; } };
    const watch: Strategy = { name: 'watch', judge: (look) => { seen.push({ ...look }); return { verdict: 'good', why: 'so' }; } };
    expect((await judge([north, south], [spoil, watch], { atOnce: 1 })).counts.right).toBe(2);
    expect(seen[0]).toMatchObject({ answer: 'It is 41250.', expect: { says: ['41250'] }, recording: { events: [] } });
  });

  it.each([1, 3])('look side by side, but never more than %d at once, and the slowest does not mix up the rows', async (atOnce) => {
    const waiting: (() => void)[] = [];
    let most = 0;
    const slow = (name: string): Strategy => ({ name, judge: async ({ runId }) => {
      await new Promise<void>((done) => { waiting.push(done); most = Math.max(most, waiting.length); void Promise.resolve().then(() => setImmediate(() => waiting.pop()?.())); });
      return { verdict: 'good', why: `${name} ${runId}` };
    } });
    const { cases: judged } = await judge([north, { ...north, id: 'n2' }, south], [slow('a'), slow('b')], { atOnce });
    expect(judged.flatMap(({ runs }) => runs.map(({ cells }) => cells.slice(2).map(({ why }) => why)))).toEqual([['a n1', 'b n1'], ['a n2', 'b n2'], ['a s1', 'b s1']]);
    expect(most).toBe(atOnce);
  });
});
