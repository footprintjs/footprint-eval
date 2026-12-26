import { describe, expect, it } from 'vitest';

import { call, step } from '../../test/support/steps.js';
import { whereTheyPart, type Step } from './index.js';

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
    const [tight, wide] = ['{"heat":5}', '{"heat": 5}'];
    expect(whereTheyPart([call('1', 'look', tight), call('1', 'look', tight)], call('1', 'look', wide))).toMatchObject({ found: 'yes', field: 'result' });
  });

  it('is named beside the first difference when it cannot be opened, because the change may hide there', () => {
    const prose = (heat: number, at: string) => `Heat ${String(heat)} at ${at}`;
    expect(whereTheyPart(old(prose), [...call('1', 'look', prose(7, '10:03')), end('It is 7')])).toMatchObject({ found: 'yes', event: 'agent.turn_end', field: 'finalContent', varying: ['stream.tool_end (look) result'] });
  });

  it('is not opened when that would lose something, so the change is not denied', () => {
    const texts = (value: string) => (at: number) => call('1', 'look', `{"at":${String(at)},${value}}`);
    const hidden = { found: 'no', varying: ['stream.tool_end (look) result'] };
    const [long, other] = [texts('"id":12345678901234567890'), texts('"id":12345678901234567891')];
    expect(whereTheyPart([long(1), long(2)], other(3))).toEqual(hidden);
    const [twice, once] = [texts('"heat":5,"heat":6'), texts('"heat":7,"heat":6')];
    expect(whereTheyPart([twice(1), twice(2)], once(3))).toEqual(hidden);
    const nested = (at: number, heat: number) => call('1', 'look', JSON.stringify({ at, page: { heat, note: 'a "quoted": 5' }, rows: [{ heat }, { heat }] }));
    expect(whereTheyPart([nested(1, 5), nested(2, 5)], nested(3, 6))).toMatchObject({ found: 'yes', field: 'result.page.heat' });
  });

  it('is named beside another step and a longer run too', () => {
    const prose = (at: string, ...more: Step[]) => [...call('1', 'look', `at ${at}`), ...more];
    expect(whereTheyPart([prose('1', step('a')), prose('2', step('a'))], prose('3', step('b')))).toMatchObject({ found: 'yes', step: 3, varying: ['stream.tool_end (look) result'] });
    expect(whereTheyPart([prose('1'), prose('2')], prose('3', step('b')))).toMatchObject({ found: 'yes', step: 3, varying: ['stream.tool_end (look) result'] });
  });
});

describe('strange data', () => {
  const nested = (depth: number, value: number) => JSON.parse('['.repeat(depth) + String(value) + ']'.repeat(depth)) as unknown;

  it.each([90, 5000, 200_000])('nested %d deep does not break the comparison', (depth) => {
    const data = (value: number) => call('1', 'look', nested(depth, value));
    expect(whereTheyPart([data(1), data(1)], data(2))).toMatchObject({ found: 'yes', event: 'stream.tool_end (look)' });
    expect(whereTheyPart([data(1), data(1)], data(1))).toEqual({ found: 'no', varying: [] });
    const text = (value: number) => call('1', 'look', '['.repeat(depth) + String(value) + ']'.repeat(depth));
    expect(whereTheyPart([text(1), text(1)], text(2))).toMatchObject({ found: 'yes', event: 'stream.tool_end (look)' });
  });

  it('is the same in whatever order its keys come', () => {
    expect(whereTheyPart([call('1', 'look', { a: 1, b: 2 }), call('1', 'look', { a: 1, b: 2 })], call('1', 'look', { b: 2, a: 1 }))).toEqual({ found: 'no', varying: [] });
  });

  it('may have a key that every object has by birth', () => {
    const [one, other] = [{ constructor: 5 }, {}];
    expect(whereTheyPart([call('1', 'look', one), call('1', 'look', one)], call('1', 'look', other))).toMatchObject({ field: 'result.constructor', before: '5', after: 'nothing' });
    // It comes and goes in the old runs too, so it is noise like any other key.
    expect(whereTheyPart([call('1', 'look', { a: 1 }), call('1', 'look', {})], call('1', 'look', { a: 1, constructor: 5 }))).toMatchObject({ found: 'no' });
  });

  it('gets its names quoted when they could be mistaken for something else', () => {
    const odd = (value: number, toolName = 'look') => [step('stream.tool_end', { toolName, result: { 'x\nstill right': value } })];
    expect(whereTheyPart([odd(1), odd(1)], odd(2))).toMatchObject({ field: 'result["x\\nstill right"]' });
    expect(whereTheyPart([odd(1, 'a) b\nc'), odd(1, 'a) b\nc')], odd(2, 'a) b\nc'))).toMatchObject({ event: 'stream.tool_end ("a) b\\nc")' });
    const type = (value: number) => [{ type: 'x\nstill right', payload: { value } }];
    expect(whereTheyPart([type(1), type(1)], type(2))).toMatchObject({ event: '"x\\nstill right"' });
  });
});
