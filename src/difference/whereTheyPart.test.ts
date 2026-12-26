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
    expect(whereTheyPart([run(1, [5, 6]), run(2, [5, 6])], run(3, [5, 7]))).toEqual({ found: 'yes', step: 2, of: 3, event: 'tool_end', field: 'result.rows[1].heat', before: '6', after: '7', place: 'tool_end result.rows[].heat' });
  });

  it('finds nothing when only noise differs', () => {
    expect(whereTheyPart([run(1, [5]), run(2, [5])], run(3, [5]))).toMatchObject({ found: 'no' });
  });

  it('never blames time, even when both old runs happened to take equally long', () => {
    const slow = run(3, [5]).map((one, i) => (i === 0 ? step('start', { callId: 'c3', tookMs: 900 }) : one));
    expect(whereTheyPart([run(1, [5]), run(2, [5])], slow)).toMatchObject({ found: 'no' });
  });

  it.each([
    (size: number) => ({ usage: { output: size } }),
    (size: number) => ({ totalOutputTokens: size }),
    (size: number) => ({ budget: { used: size } }),
    (size: number) => ({ sourceBreakdown: { 'tool-result': { chars: size } } }),
  ])('never blames how long a text is: %s', (measure) => {
    const measured = (id: number, size: number) => [...run(id, [5]), step('measured', measure(size))];
    expect(whereTheyPart([measured(1, 12), measured(2, 12)], measured(3, 15))).toMatchObject({ found: 'no' });
  });

  it('does blame a time or a size that a tool returned', () => {
    const tool = (latencyMs: number) => [step('tool_end', { result: { latencyMs, usage: { input: 1 } }, durationMs: latencyMs })];
    expect(whereTheyPart([tool(5), tool(5)], tool(900))).toMatchObject({ found: 'yes', field: 'result.latencyMs' });
  });

  it('ignores in how many pieces a text was streamed', () => {
    const token = step('stream.token', { content: 'x' });
    expect(whereTheyPart([run(1, [5]), [token, ...run(2, [5])]], [token, token, ...run(3, [5])])).toMatchObject({ found: 'no' });
  });

  it('shows another step, a missing end and an extra step', () => {
    const old = [run(1, [5]), run(2, [5])];
    expect(whereTheyPart(old, [run(3, [5])[0]!, step('ask')])).toMatchObject({ found: 'yes', step: 2, before: 'tool_end', after: 'ask' });
    expect(whereTheyPart(old, run(3, [5]).slice(0, 2))).toMatchObject({ found: 'yes', step: 3, after: 'the run ends' });
    expect(whereTheyPart(old, run(3, [5], [step('again')]))).toMatchObject({ found: 'yes', step: 4, before: 'the run ends', after: 'again' });
  });
});

/** A step of one tool, the way AgentFootprint writes it: the end gives only the id of the call. */
const call = (id: string, toolName: string, result: unknown): Step[] => [step('stream.tool_start', { toolCallId: id, toolName, args: {} }), step('stream.tool_end', { toolCallId: id, result })];

describe('noise belongs to one step, one tool and one row', () => {
  it('does not let a tool that always changes hide a change in another', () => {
    const both = (clock: number, look: string) => [...call('1', 'clock', clock), ...call('2', 'look', look)];
    expect(whereTheyPart([both(1, 'a'), both(2, 'a')], both(3, 'b'))).toMatchObject({ found: 'yes', step: 4, event: 'stream.tool_end (look)', place: 'stream.tool_end (look) result' });
  });

  it('does not let one part of the prompt hide another', () => {
    const prompt = (system: string, message: string) => [step('context.injected', { slot: 'system-prompt', rawContent: system }), step('context.injected', { slot: 'messages', rawContent: message })];
    expect(whereTheyPart([prompt('a', '1'), prompt('a', '2')], prompt('b', '3'))).toMatchObject({ found: 'yes', step: 1, event: 'context.injected (system-prompt)' });
  });

  it('does not let one row hide the next', () => {
    const rows = (...heat: number[]) => call('1', 'look', heat.map((one) => ({ heat: one })));
    expect(whereTheyPart([rows(1, 5), rows(2, 5)], rows(3, 6))).toMatchObject({ found: 'yes', field: 'result[1].heat' });
  });

  it('knows a fresh name or an extra row as noise where the old runs have them too', () => {
    const job = (id: string) => call('1', 'look', { [id]: 'done', heat: 5 });
    expect(whereTheyPart([job('job-1'), job('job-2')], job('job-3'))).toMatchObject({ found: 'no' });
    const rows = (...ids: number[]) => call('1', 'look', { ids });
    expect(whereTheyPart([rows(1), rows(1, 2)], rows(1, 2, 3))).toMatchObject({ found: 'no' });
    expect(whereTheyPart([rows(1), rows(1)], rows(1, 2))).toMatchObject({ found: 'yes', field: 'result.ids[1]' });
    expect(whereTheyPart([rows(1), rows(1, 2)], rows(9))).toMatchObject({ found: 'yes', field: 'result.ids[0]' });
  });

  it('counts everything inside a changing field as changing', () => {
    const look = (value: unknown) => call('1', 'look', { value });
    expect(whereTheyPart([look({ a: 1 }), look(null)], look({ a: 2 }))).toMatchObject({ found: 'no' });
  });

  it('measures it over all old runs, not only the first two', () => {
    const say = (text: string) => [step('end', { text })];
    for (const old of [['a', 'a', 'b'], ['a', 'b', 'a'], ['b', 'a', 'a']]) expect(whereTheyPart(old.map(say), say('c'))).toMatchObject({ found: 'no' });
    const [short, long] = [[step('a')], [step('a'), step('b')]];
    for (const old of [[short, short, long], [short, long, short]]) expect(whereTheyPart(old, long)).toMatchObject({ found: 'unknown' });
    const [left, right] = [[step('a'), step('l'), step('z', { v: 1 })], [step('a'), step('r'), step('z', { v: 1 })]];
    for (const old of [[left, left, right], [left, right, left]]) expect(whereTheyPart(old, [step('a'), step('l'), step('z', { v: 2 })])).toMatchObject({ found: 'unknown', why: expect.stringContaining('after step 1') });
  });

  it('names where a change could still hide, and only there', () => {
    const say = (text: string, id: number) => [step('start', { id: 7 }), step('end', { text, id })];
    expect(whereTheyPart([say('a', 1), say('b', 2)], say('c', 2))).toEqual({ found: 'no', varying: ['end text'] });
    expect(whereTheyPart([say('a', 1), say('b', 1), say('c', 1)], say('c', 1))).toEqual({ found: 'no', varying: [] });
    expect(whereTheyPart([say('a', 1), say('a', 1)], say('a', 1))).toEqual({ found: 'no', varying: [] });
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
