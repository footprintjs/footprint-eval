import { describe, expect, it } from 'vitest';

import type { Numbers, RunNumbers } from '../numbers/index.js';
import { numbersIn, pageTook } from './numbers.js';

const runOf = (more: Partial<RunNumbers> = {}): RunNumbers => ({ runId: 'r', question: 'q', seconds: 1.5, modelCalls: 1, toolCalls: 1, notKnown: [], steps: [{ kind: 'model', milliseconds: 400, tokens: { input: 5, output: 7, cacheRead: 20, cacheWrite: 0, thinking: 0 }, dollars: 0.00012 }, { kind: 'tool', tool: 'find', input: { a: 1 }, end: 'worked', milliseconds: 0 }], ...more });
/** Eight runs of eight questions, each this many seconds long. */
const numbers = (seconds: number, more: Partial<Numbers> = {}): Numbers => ({ seconds: { middle: seconds, slowest: seconds }, modelCalls: 1, toolCalls: 1, notKnown: [], runs: Array.from({ length: 8 }, (_, at) => runOf({ runId: String(at), question: String(at), seconds })), ...more });

describe('the table of what every version took', () => {
  it('has a word only where a later version is clearly another one than the first', () => {
    const page = numbersIn([{ name: 'A', numbers: numbers(1) }, { name: 'B', numbers: numbers(2) }, { name: 'C', numbers: numbers(1) }])!;
    expect(page.heads).toEqual(['seconds, middle run', 'seconds, slowest run', 'model calls', 'tool calls', 'tokens']);
    expect(page.rows.map(({ version, cells }) => [version, cells.map(({ word }) => word).filter(Boolean)])).toEqual([['A', []], ['B', ['slower']], ['C', []]]);
    expect(page.rows[1]!.cells.map(({ text }) => text)).toEqual(['2', '2', '1', '1', 'not known']);
  });
  it('shows dollars when one version has a price, and says "at least" and "not known"', () => {
    const page = numbersIn([{ name: 'A', numbers: numbers(1, { dollars: { together: 0.5, isAll: false } }) }, { name: 'B', numbers: numbers(1) }])!;
    expect(page.heads.slice(-2)).toEqual(['dollars a run', 'dollars together']);
    expect(page.rows.map(({ cells }) => cells.slice(-2).map(({ text }) => text))).toEqual([['not known', 'at least 0.5'], ['not known', 'not known']]);
  });
  it('writes a clear difference with as many digits as it takes to see it', () => {
    const [old, now] = [12310, 12335].map((tokens) => ({ ...numbers(1), tokens, runs: numbers(1).runs.map((run) => ({ ...run, tokens })) }));
    const { rows } = numbersIn([{ name: 'A', numbers: old }, { name: 'B', numbers: now }])!;
    expect(rows.map(({ cells }) => cells.at(-1))).toEqual([{ text: '12,310' }, { text: '12,340', word: 'more tokens' }]);
  });
  it('says in how many questions, when the numbers in the table say the opposite', () => {
    const version = (seconds: readonly number[]) => ({ ...numbers(1), seconds: { middle: seconds.reduce((sum, one) => sum + one, 0) / seconds.length, slowest: Math.max(...seconds) }, runs: seconds.map((one, at) => ({ ...numbers(1).runs[0]!, question: `q${String(at)}`, seconds: one })) });
    const { rows } = numbersIn([{ name: 'A', numbers: version([99, ...Array.from({ length: 11 }, () => 2)]) }, { name: 'B', numbers: version(Array.from({ length: 12 }, () => 4)) }])!;
    expect(rows[1]!.cells[0]).toEqual({ text: '4', word: 'slower in 11 of 12 questions' });
  });
  it('also when only a question that the new version was never asked turned them round', () => {
    const version = (some: readonly (readonly [string, number])[]) => ({ ...numbers(1), seconds: { middle: some.reduce((sum, [, one]) => sum + one, 0) / some.length, slowest: 99 }, runs: some.map(([question, seconds]) => runOf({ question, seconds })) });
    const eight = (seconds: number) => Array.from({ length: 8 }, (_, at) => [String(at), seconds] as const);
    const { rows } = numbersIn([{ name: 'A', numbers: version([...eight(2), ['gone', 99]]) }, { name: 'B', numbers: version(eight(4)) }])!;
    expect(rows[1]!.cells[0]).toEqual({ text: '4', word: 'slower in 8 of 9 questions' });
  });
  it('is not there when nobody counted, says which version was not, and compares with nothing when that is the first one', () => {
    expect(numbersIn([{ name: 'A', numbers: undefined }])).toBeUndefined();
    const { rows } = numbersIn([{ name: 'A', numbers: undefined }, { name: 'B', numbers: numbers(1) }, { name: 'C', numbers: numbers(9) }])!;
    expect(rows.map(({ version, cells }) => [version, cells.some(({ word }) => word)])).toEqual([['A', false], ['B', false], ['C', false]]);
    expect(rows.map(({ cells }) => cells[2]!.text)).toEqual(['not counted', '1', '1']);
    expect(numbersIn([{ name: 'A', numbers: numbers(1) }, { name: 'B', numbers: undefined }])!.rows[1]!.cells.map(({ text }) => text)).toEqual(Array.from({ length: 5 }, () => 'not counted'));
  });
});

describe('the steps of one run', () => {
  it('are told in order, with what each one read, wrote, cost and was asked', () => {
    expect(pageTook(runOf({ spent: { dollars: 0.00012, isAll: true } }))).toEqual({
      sum: '1.5 s, 1 model call, 1 tool call, 0.00012 dollars',
      steps: [{ what: 'model', about: 'read 25 tokens, wrote 7, 0.00012 dollars', end: '0.4 s' }, { what: 'find', about: '{"a":1}', end: 'under 0.001 s' }],
    });
  });
  it('say what is not known, what failed and what never came back', () => {
    const { seconds: _, ...rest } = runOf({ spent: { dollars: 0, isAll: false }, steps: [{ kind: 'model' }, { kind: 'tool', tool: 'find', end: 'failed', milliseconds: 20 }, { kind: 'tool', tool: 'find', end: 'no result' }] });
    expect(pageTook(rest)).toEqual({ sum: 'time not known, 1 model call, 2 tool calls, cost not known', steps: [{ what: 'model', about: 'tokens not known', end: 'time not known' }, { what: 'find', about: '', end: '0.02 s, failed' }, { what: 'find', about: '', end: 'no result' }] });
    expect(pageTook(runOf({ steps: [], notKnown: ['the recording is not whole, so nothing of it counts here'] }))).toEqual({ sum: 'Its steps are not known: the recording is not whole, so nothing of it counts here', steps: [] });
  });
  it('count a call without a step, say what a helping call was for, and round no count of tokens', () => {
    const tokens = { input: 12345, output: 1234, cacheRead: 0, cacheWrite: 0, thinking: 0 };
    const { sum, steps } = pageTook(runOf({ modelCalls: 3, steps: [{ kind: 'model', helps: 'memory', tokens }, { kind: 'model', helps: 'skill' }] }));
    expect(sum).toBe('1.5 s, 3 model calls, 0 tool calls');
    expect(steps.map(({ what, about }) => [what, about])).toEqual([['model, to shorten a memory', 'read 12,345 tokens, wrote 1,234'], ['model, to choose a skill', 'tokens not known']]);
  });
  it('say "at least" when a call may be missing among the steps, or the run did not come to its end', () => {
    const { seconds: _, modelCalls: __, ...rest } = runOf();
    expect(pageTook({ ...rest, seconds: 2 }).sum).toBe('2 s, at least 1 model call, 1 tool call');
    expect(pageTook({ ...rest, atLeast: { seconds: 3, modelCalls: 9, toolCalls: 1 } }).sum).toBe('at least 3 s, at least 9 model calls, 1 tool call');
    expect(pageTook({ ...rest, atLeast: { modelCalls: 1 } }).sum).toBe('time not known, at least 1 model call, 1 tool call');
  });
  it('say what the model thought when that is counted beside what it wrote', () => {
    const tokens = { input: 1000, output: 100, cacheRead: 0, cacheWrite: 0, thinking: 1500 };
    expect(pageTook(runOf({ steps: [{ kind: 'model', tokens }] })).steps[0]!.about).toBe('read 1,000 tokens, wrote 100, thought 1,500 beside that');
  });
  it('cut a long input, and write out what could turn the direction of our words', () => {
    const { steps: [first, second] } = pageTook(runOf({ steps: [{ kind: 'tool', tool: 'a\u202eb', input: 'x'.repeat(5000), end: 'worked' }, { kind: 'tool', tool: 'b', input: '\u202e', end: 'worked' }] }));
    expect(first!.about).toHaveLength(300);
    expect(pageTook(runOf({ steps: [{ kind: 'tool', tool: 'a', input: '😀'.repeat(400), end: 'worked' }] })).steps[0]!.about).toMatch(/^"😀+…$/u);
    expect([first!.what, second!.about]).toEqual(['a\\u{202e}b', '"\\u{202e}"']);
  });
});
