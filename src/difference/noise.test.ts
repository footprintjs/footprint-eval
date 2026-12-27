import { describe, expect, it } from 'vitest';

import { call, run, step } from '../../test/support/steps.js';
import { whereTheyPart, type Step } from './index.js';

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

describe('a model that thinks when it likes', () => {
  /** What AgentFootprint 22.3 records with a real connection to Anthropic, shortened: a step of its own, and a copy in the conversation. */
  const round = (thinks: boolean, id: number, stopped = 'tool_use'): Step[] => {
    const kept = { ...(thinks && { thinkingBlocks: [{ type: 'thinking', content: '', signature: `s${String(id)}` }] }), replay: { id: `msg${String(id)}`, layout: [...(thinks ? [{ type: 'thinking', index: 0 }] : []), { type: 'tool', index: 0 }], contentDigest: `d${String(thinks)}`, binding: { priorThinking: thinks ? ['p'] : [] } } };
    return [step('stream.llm_end', { stopReason: stopped }), ...(thinks ? [step('stream.thinking_end', { blockCount: 1, blocks: kept.thinkingBlocks })] : []), step('agent.iteration_end', { history: [{ role: 'user', content: 'q' }, { role: 'assistant', content: '', ...kept }] })];
  };
  const asked = (thinks: boolean, id: number, heat: number): Step[] => [...round(thinks, id), ...call('1', 'look', { heat })];
  const [always, never, sometimes] = [[true, true], [false, false], [true, false]].map((old) => old.map((thinks, id) => asked(thinks, id, 5))) as [Step[][], Step[][], Step[][]];

  it.each([['always', always], ['never', never], ['sometimes', sometimes]])('is not blamed, and the tool is, when the old version %s thought', (_, old) => {
    for (const thinks of [true, false]) {
      expect(whereTheyPart(old, asked(thinks, 9, 7))).toMatchObject({ found: 'yes', step: 4, of: 4, event: 'stream.tool_end (look)', field: 'result.heat', varying: [] });
      expect(whereTheyPart(old, asked(thinks, 9, 5))).toEqual({ found: 'no', varying: [] });
    }
  });
  it('is still blamed for what it did, and for what the conversation holds beside the thought', () => {
    expect(whereTheyPart(sometimes, [...round(true, 9, 'end_turn'), ...call('1', 'look', { heat: 5 })])).toMatchObject({ found: 'yes', field: 'stopReason' });
    const said = (thinks: boolean, content: string): Step[] => round(thinks, 1).map((one) => (one.type.endsWith('iteration_end') ? step('agent.iteration_end', { history: [{ ...(one.payload as { history: object[] }).history[1], content }] }) : one));
    expect(whereTheyPart([said(true, 'a'), said(false, 'a')], said(true, 'b'))).toMatchObject({ found: 'yes', field: 'history[0].content' });
    const other = (replays: number): Step[] => [step('agent.iteration_end', { history: [{ replays }] })];
    expect(whereTheyPart([other(1), other(1)], other(2))).toMatchObject({ found: 'yes', field: 'history[0].replays' });
  });
  it('and a tool that returns something with those names is compared like any other', () => {
    const tool = (thinkingBlocks: string, replay: string): Step[] => call('1', 'look', { history: [{ thinkingBlocks, replay }] });
    expect(whereTheyPart([tool('a', 'x'), tool('a', 'x')], tool('b', 'x'))).toMatchObject({ found: 'yes', field: 'result.history[0].thinkingBlocks' });
    expect(whereTheyPart([tool('a', 'x'), tool('a', 'x')], tool('a', 'y'))).toMatchObject({ found: 'yes', field: 'result.history[0].replay' });
  });
});

it('stays quick when a tool returns thousands of rows that all change', () => {
  const rows = (seed: number) => call('1', 'look', Array.from({ length: 3000 }, (_, i) => ({ id: i, at: `${String(seed)}-${String(i)}`, more: seed * i })));
  const start = performance.now();
  expect(whereTheyPart([rows(1), rows(2)], rows(3))).toMatchObject({ found: 'no' });
  expect(performance.now() - start).toBeLessThan(5000);
}, 60_000);
