import { describe, expect, it } from 'vitest';

import { whereTheyPart, type Step } from './index.js';

const step = (type: string, payload: object = {}): Step => ({ type: `agentfootprint.${type}`, payload });
/** One run: an id and wording that change every time, a tool result, and an answer. */
const run = (id: number, rows: number[], more: Step[] = []): Step[] => [
  step('start', { callId: `c${String(id)}`, tookMs: 5 }),
  step('tool_end', { result: { rows: rows.map((heat) => ({ heat })) } }),
  step('end', { text: `wording ${String(id)}` }),
  ...more,
];

describe('where two versions part ways', () => {
  it('points to the first field that really changed, past everything that changes anyway', () => {
    expect(whereTheyPart([run(1, [5, 6]), run(2, [5, 6])], run(3, [5, 7]))).toEqual({ found: 'yes', step: 2, of: 3, event: 'tool_end', field: 'result.rows[1].heat', before: '6', after: '7' });
  });

  it('finds nothing when only noise differs', () => {
    expect(whereTheyPart([run(1, [5]), run(2, [5])], run(3, [5]))).toEqual({ found: 'no' });
  });

  it('never blames time, even when both old runs happened to take equally long', () => {
    const slow = run(3, [5]).map((one, i) => (i === 0 ? step('start', { callId: 'c3', tookMs: 900 }) : one));
    expect(whereTheyPart([run(1, [5]), run(2, [5])], slow)).toEqual({ found: 'no' });
  });

  it.each([
    (size: number) => ({ usage: { output: size } }),
    (size: number) => ({ totalOutputTokens: size }),
    (size: number) => ({ budget: { used: size } }),
    (size: number) => ({ sourceBreakdown: { 'tool-result': { chars: size } } }),
  ])('never blames how long a text is: %s', (measure) => {
    const measured = (id: number, size: number) => [...run(id, [5]), step('measured', measure(size))];
    expect(whereTheyPart([measured(1, 12), measured(2, 12)], measured(3, 15))).toEqual({ found: 'no' });
  });

  it('does blame a time or a size that a tool returned', () => {
    const tool = (latencyMs: number) => [step('tool_end', { result: { latencyMs, usage: { input: 1 } }, durationMs: latencyMs })];
    expect(whereTheyPart([tool(5), tool(5)], tool(900))).toMatchObject({ found: 'yes', field: 'result.latencyMs' });
  });

  it('ignores in how many pieces a text was streamed', () => {
    const token = step('stream.token', { content: 'x' });
    expect(whereTheyPart([run(1, [5]), [token, ...run(2, [5])]], [token, token, ...run(3, [5])])).toEqual({ found: 'no' });
  });

  it('shows another step, a missing end and an extra step', () => {
    const old = [run(1, [5]), run(2, [5])];
    expect(whereTheyPart(old, [run(3, [5])[0]!, step('ask')])).toMatchObject({ found: 'yes', step: 2, before: 'tool_end', after: 'ask' });
    expect(whereTheyPart(old, run(3, [5]).slice(0, 2))).toMatchObject({ found: 'yes', step: 3, after: 'the run ends' });
    expect(whereTheyPart(old, run(3, [5], [step('again')]))).toMatchObject({ found: 'yes', step: 4, before: 'the run ends', after: 'again' });
  });
});

describe('when it cannot know, it says so', () => {
  it('with one old run, because nobody can tell noise from a change', () => {
    expect(whereTheyPart([run(1, [5])], run(3, [7]))).toMatchObject({ found: 'unknown' });
    expect(whereTheyPart([], run(3, [7]))).toMatchObject({ found: 'unknown' });
  });

  it('after the step where the old version stops repeating itself', () => {
    const wanders = [run(2, [5])[0]!, step('elsewhere')];
    expect(whereTheyPart([run(1, [5]), wanders], run(3, [7]))).toMatchObject({ found: 'unknown', why: expect.stringContaining('after step 1') });
    expect(whereTheyPart([run(1, [5]), run(2, [5], [step('again')])], run(3, [5], [step('again')]))).toMatchObject({ found: 'unknown' });
  });

  it('but still shows a change that comes before that step', () => {
    const before = [run(1, [5], [step('a')]), run(2, [5], [step('b')])];
    expect(whereTheyPart(before, run(3, [7], [step('a')]))).toMatchObject({ found: 'yes', step: 2 });
  });
});
