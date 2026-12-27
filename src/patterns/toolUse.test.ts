import { expect, it } from 'vitest';

import { toolUse } from './toolUse.js';

const call = (tool: string, end: 'worked' | 'failed' | 'no result' = 'worked') => ({ tool, end, reply: 0 });

it('counts runs, calls, failed calls, calls without a result, and runs that called a tool more than once', () => {
  expect(toolUse([[call('a'), call('a', 'failed'), call('b', 'no result')], [call('a')], []])).toEqual([
    { tool: 'a', runs: 2, calls: 3, failed: 1, noResult: 0, repeatedIn: 1 },
    { tool: 'b', runs: 1, calls: 1, failed: 0, noResult: 1, repeatedIn: 0 },
  ]);
});
it('puts the tool that most runs called first, and equal ones by name', () => {
  expect(toolUse([[call('c'), call('b')], [call('c')], [call('a'), call('a'), call('a')]]).map(({ tool }) => tool)).toEqual(['c', 'a', 'b']);
  expect(toolUse([])).toEqual([]);
});
