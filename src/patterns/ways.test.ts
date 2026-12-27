import { describe, expect, it } from 'vitest';

import { sameWay, wayOf } from './ways.js';

const call = (tool: string, reply: number, end: 'worked' | 'failed' | 'no result' = 'worked') => ({ tool, reply, end });

describe('the way of one run', () => {
  it.each([
    ['the tools in order', [call('b', 0), call('a', 1)], 'b, a'],
    ['a word at a call that failed', [call('a', 0, 'failed'), call('a', 1)], 'a (failed), a'],
    ['other words at a call that never ended, because waiting is not failing', [call('a', 0, 'no result')], 'a (no result)'],
    ['one step for tools out of one reply, sorted', [call('b', 0), call('a', 0), call('c', 1)], 'a + b, c'],
    ['quotes around a name that could be taken for something else', [call('a, b', 0)], '"a, b"'],
    ['words for a run without tools', [], 'no tool'],
  ])('is %s', (_, calls, way) => expect(wayOf(calls)).toBe(way));
});

it('groups runs that went the same way, the most frequent first, and says which of them crashed', () => {
  const took = (run: string, way: string, crashed = false) => ({ run, way, crashed });
  expect(sameWay([took('1', 'a'), took('2', 'b', true), took('3', 'b')])).toEqual([{ way: 'b', runs: ['2', '3'], crashed: ['2'] }, { way: 'a', runs: ['1'], crashed: [] }]);
});
