import { expect, it } from 'vitest';

import { whatRepeats } from './index.js';

it('puts the most frequent first, counts a place once, and does not depend on the order', () => {
  const sightings = [{ what: 'b', where: '1' }, { what: 'a', where: '2' }, { what: 'a', where: '3' }, { what: 'a', where: '3' }, { what: 'c', where: '1' }];
  const expected = [{ what: 'a', seenIn: ['2', '3'] }, { what: 'b', seenIn: ['1'] }, { what: 'c', seenIn: ['1'] }];
  expect(whatRepeats(sightings)).toEqual(expected);
  expect(whatRepeats([...sightings].reverse()).map(({ what }) => what)).toEqual(['a', 'b', 'c']);
  expect(whatRepeats([])).toEqual([]);
});
