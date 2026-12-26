import { describe, expect, it } from 'vitest';

import { laidOut } from './json.js';

describe('JSON anywhere in a text is laid out, and nothing else is touched', () => {
  it.each([
    ['a {"x":[1,2],"y":"b,c"} d', 'a {"x":[1, 2], "y":"b,c"} d'],
    ['[1,2] and [3,4], 5,6', '[1, 2] and [3, 4], 5,6'],
    ['A 5" pipe: {"ids":[1,2]}', 'A 5" pipe: {"ids":[1, 2]}'],
    [String.raw`A 5" pipe: {"note":"5\t6"}`, 'A 5" pipe: {"note":"5\t6"}'],
    ['[see } {"ids":[1,2]}]', '[see } {"ids":[1, 2]}]'],
    ['[see {"ids":[1,2]}]', '[see {"ids":[1, 2]}]'],
    ['a ] b } c [1,2', 'a ] b } c [1,2'],
    ['{a,b}', '{a,b}'],
    ['', ''],
  ])('%j', (text, expected) => expect(laidOut(text)).toBe(expected));

  it('and an absurd one does not keep it busy', () => {
    const start = performance.now();
    laidOut('['.repeat(50_000) + 'x' + ']'.repeat(50_000));
    expect(performance.now() - start).toBeLessThan(2000);
  });
});
