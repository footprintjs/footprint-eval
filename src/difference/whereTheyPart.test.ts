import { describe, expect, it } from 'vitest';

import { isTheAnswer, whereTheyPart, type Difference, type Step } from './index.js';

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
    expect(whereTheyPart([run(1, [5, 6]), run(2, [5, 6])], run(3, [5, 7]))).toEqual({ found: 'yes', step: 2, of: 3, event: 'tool_end', field: 'result.rows[1].heat', before: '6', after: '7', place: 'tool_end result.rows[].heat', varying: ['start callId'] });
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
    expect(whereTheyPart([look({ a: 1 }), look(null)], look({ a: 2 }))).toEqual({ found: 'no', varying: ['stream.tool_end (look) result.value.a'] });
    expect(whereTheyPart([look(null), look({ a: 1 })], look({ a: 2 }))).toEqual({ found: 'no', varying: ['stream.tool_end (look) result.value'] });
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

describe('a tool that returns one text', () => {
  const end = (finalContent: string) => step('agent.turn_end', { finalContent });
  const old = (text: (heat: number, at: string) => string) => [[...call('1', 'look', text(5, '10:01')), end('It is 5')], [...call('1', 'look', text(5, '10:02')), end('It is 5')]];

  it('is opened when the text is JSON, so its time does not hide its data', () => {
    const json = (heat: number, at: string) => JSON.stringify({ heat, at });
    expect(whereTheyPart(old(json), [...call('1', 'look', json(7, '10:03')), end('It is 7')])).toMatchObject({ found: 'yes', event: 'stream.tool_end (look)', field: 'result.heat', before: '5', after: '7' });
    expect(whereTheyPart(old(json), [...call('1', 'look', json(5, '10:03')), end('It is 5')])).toMatchObject({ found: 'no' });
  });

  it('is not mixed up when a list becomes an object', () => {
    expect(whereTheyPart([call('1', 'look', [5]), call('1', 'look', [5])], call('1', 'look', { heat: 5 }))).toMatchObject({ found: 'yes', field: 'result', before: '[5]', after: '{"heat":5}' });
  });

  it('still differs when only the spelling of the JSON does', () => {
    const [one, other] = ['{"heat":12345678901234567890}', '{"heat":12345678901234567891}'];
    expect(whereTheyPart([call('1', 'look', one), call('1', 'look', one)], call('1', 'look', other))).toMatchObject({ found: 'yes', field: 'result' });
  });

  it('is named beside the first difference when it cannot be opened, because the change may hide there', () => {
    const prose = (heat: number, at: string) => `Heat ${String(heat)} at ${at}`;
    const found = whereTheyPart(old(prose), [...call('1', 'look', prose(7, '10:03')), end('It is 7')]) as Difference;
    expect(found).toMatchObject({ found: 'yes', event: 'agent.turn_end', field: 'finalContent', varying: ['stream.tool_end (look) result'] });
    expect(isTheAnswer(found)).toBe(true);
    expect(isTheAnswer({ ...found, event: 'stream.tool_end (look)' })).toBe(false);
    expect(isTheAnswer({ ...found, field: 'finalContent.any' })).toBe(true);
    expect(isTheAnswer({ ...found, field: 'stoppedEarly' })).toBe(false);
  });

  it('is named beside another step and a longer run too', () => {
    const prose = (at: string, ...more: Step[]) => [...call('1', 'look', `at ${at}`), ...more];
    expect(whereTheyPart([prose('1', step('a')), prose('2', step('a'))], prose('3', step('b')))).toMatchObject({ found: 'yes', step: 3, varying: ['stream.tool_end (look) result'] });
    expect(whereTheyPart([prose('1'), prose('2')], prose('3', step('b')))).toMatchObject({ found: 'yes', step: 3, varying: ['stream.tool_end (look) result'] });
  });
});

describe('noise does not spread', () => {
  it('through a key that has a dot in it', () => {
    const hosts = (one: number, other: number) => call('1', 'look', { 'a': one, 'a.b': other });
    expect(whereTheyPart([hosts(1, 5), hosts(2, 5)], hosts(3, 6))).toMatchObject({ found: 'yes', field: 'result["a.b"]' });
    const jobs = (id: string) => call('1', 'look', { [`job.${id}`]: 'done' });
    expect(whereTheyPart([jobs('1'), jobs('2')], jobs('3'))).toMatchObject({ found: 'no' });
  });

  it('from one uneven list to another', () => {
    const lists = (ids: number[], rows: number[]) => call('1', 'look', { ids, rows });
    expect(whereTheyPart([lists([1], [1, 2]), lists([1, 2], [1, 2])], lists([1], [1]))).toMatchObject({ found: 'yes', field: 'result.rows[1]' });
  });

  it('from one field of a row to the loss of the whole row', () => {
    const rows = (...times: number[]) => call('1', 'look', times.map((at) => ({ heat: 5, at })));
    expect(whereTheyPart([rows(1, 2), rows(3, 4)], rows(5))).toMatchObject({ found: 'yes', field: 'result[1]', after: 'nothing' });
    const ids = (...list: number[]) => call('1', 'look', list);
    expect(whereTheyPart([ids(1, 2), ids(3, 2)], ids(5))).toMatchObject({ found: 'yes', field: 'result[1]', after: 'nothing' });
  });

  it('and pieces of a thought are not compared, like pieces of an answer', () => {
    const thought = step('stream.thinking_delta', { content: 'hm' });
    expect(whereTheyPart([run(1, [5]), run(2, [5])], [thought, ...run(3, [5])])).toMatchObject({ found: 'no' });
  });
});

it('stays quick when a tool returns thousands of rows that all change', () => {
  const rows = (seed: number) => call('1', 'look', Array.from({ length: 3000 }, (_, i) => ({ id: i, at: `${String(seed)}-${String(i)}`, more: seed * i })));
  const start = performance.now();
  expect(whereTheyPart([rows(1), rows(2)], rows(3))).toMatchObject({ found: 'no' });
  expect(performance.now() - start).toBeLessThan(5000);
}, 60_000);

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
