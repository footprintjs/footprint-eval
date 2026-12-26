import { describe, expect, it } from 'vitest';

import { mentions, sameWords } from './index.js';

describe('mentions', () => {
  it.each([
    ['North is at 41250.', '41250'],
    ['North is at 41,250 degrees', '41250'],
    ['North is at 41250', '41,250'],
    ['It costs 1,234,567 in all', '1234567'],
    ['NORTH  is\nfine', 'north is fine'],
    ['It can’t be', "can't"],
    ['from 3 to 5.', '5'],
    ['the range 3-5', '5'],
    ['up by 12%', '12%'],
    ['minus -5 it is', '-5'],
    ['a+b (sum)', '(sum)'],
  ])('%j contains %j', (text, phrase) => expect(mentions(text, phrase)).toBe(true));

  it.each([
    ['North is at 412500', '41250'],
    ['North is at 141250', '41250'],
    ['It is 1.5', '5'],
    ['It is 5.1', '5'],
    ['It is -5', '5'],
    ['Northern sites', 'North'],
    ['site4', '4'],
    ['anything', ''],
    ['anything', '  '],
    ['a.b', 'axb'],
  ])('%j does not contain %j', (text, phrase) => expect(mentions(text, phrase)).toBe(false));
});

it('knows the same words in other clothes', () => {
  expect(sameWords('I  cannot say.', 'i cannot say.')).toBe(true);
  expect(sameWords('Yes.', 'No.')).toBe(false);
});
