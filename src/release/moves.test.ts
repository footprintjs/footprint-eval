import { expect, it } from 'vitest';

import { moveOf } from './moves.js';

const side = (right: number, wrong: number, unjudged = 0) => ({ right, wrong, unjudged });
it.each([
  ['fewer', side(5, 0), side(4, 1), 'worse', true],
  ['far fewer', side(5, 0), side(0, 5), 'worse', false],
  ['more', side(0, 5), side(1, 4), 'better', true],
  ['as many, out of more runs', side(1, 1), side(5, 5), 'same', false],
  ['nothing before, and bad now', side(0, 0), side(1, 1), 'worse', false],
  ['nothing before, and good now', side(0, 0), side(3, 0), 'same', false],
  ['nothing now', side(3, 0), side(0, 0, 3), 'same', false],
  ['old runs that nobody judged and that may have been good', side(0, 1, 9), side(0, 10), 'unsure', false],
  ['the same with fewer runs', side(0, 1, 1), side(0, 2), 'unsure', true],
  ['old runs that nobody judged, and all good now', side(0, 1, 9), side(10, 0), 'better', true],
  ['as many without a verdict as before', side(1, 1, 3), side(1, 1, 3), 'same', false],
])('%s', (_, old, now, way, mayBeChance) => expect(moveOf('a', { in: 'answers' }, old, now)).toMatchObject({ way, mayBeChance }));
it('asks for more when more columns are looked at', () => expect([1, 7].map((among) => moveOf('a', { in: 'answers' }, side(5, 0), side(0, 5), among).mayBeChance)).toEqual([false, true]));
