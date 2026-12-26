import { describe, expect, it } from 'vitest';

import { laidOut } from './json.js';

describe('JSON anywhere in a text is laid out, and nothing else is touched', () => {
  it.each([
    ['a {"x":[1,2],"y":"b,c"} d', 'a {"x":[1, 2], "y":"b,c"} d'],
    ['[1,2] and [3,4], 5,6', '[1, 2] and [3, 4], 5,6'],
    ['A 5" pipe: {"ids":[1,2]}', 'A 5" pipe: {"ids":[1, 2]}'],
    [String.raw`A 5" pipe: {"note":"5\t6"}`, 'A 5" pipe: {"note":"5\t6"}'],
    ['[see } {"ids":[1,2]}]', '[see } {"ids":[1, 2]}]'],
    ['{ "a" : [ 1 , 2 ] }', '{"a":[1, 2]}'],
    ['{"a":"  b  "}', '{"a":"  b  "}'],
    ['[1,2,]', '[1,2,]'],
    ['[see {"ids":[1,2]}]', '[see {"ids":[1, 2]}]'],
    ['a ] b } c [1,2', 'a ] b } c [1,2'],
    ['{a,b}', '{a,b}'],
    ['', ''],
  ])('%j', (text, expected) => expect(laidOut(text)).toBe(expected));

  it.each([
    ['brackets around nothing', '['.repeat(50_000) + 'x' + ']'.repeat(50_000)],
    ['brackets that never close', '[1,'.repeat(30_000)],
    ['quotation marks that never close', '["'.repeat(50_000)],
    ['lists that are not JSON', '[1 1]'.repeat(20_000)],
    ['one long list that never closes', `[${'1,'.repeat(50_000)}`],
  ])('and an absurd text does not keep it busy: %s', (_, text) => {
    const start = performance.now();
    laidOut(text);
    expect(performance.now() - start).toBeLessThan(2000);
  });
});
