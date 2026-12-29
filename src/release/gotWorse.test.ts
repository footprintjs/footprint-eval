import { expect, it } from 'vitest';

import { gotWorse, type Moved } from './gotWorse.js';

const some = (way: Moved['way'], many: number, mayBeChance = true): readonly Moved[] => Array.from({ length: many }, (_, at) => ({ id: `${way}${String(at)}`, way, mayBeChance }));

it('names all that got worse, and says which may be chance', () =>
  expect(gotWorse([...some('worse', 1), { id: 'sure', way: 'worse', mayBeChance: false }, ...some('better', 1), ...some('neither', 1)], false)).toEqual(['worse0 (may be chance)', 'sure']));
it('leaves out what luck explains when you ask for it, and never what it does not explain', () =>
  expect(gotWorse([...some('worse', 1), { id: 'sure', way: 'worse', mayBeChance: false }], true)).toEqual(['sure']));
it('names them all again when luck does not explain them together', () => {
  expect(gotWorse(some('worse', 4), true)).toEqual([]);
  expect(gotWorse(some('worse', 5), true)).toHaveLength(5);
  expect(gotWorse([...some('worse', 5), ...some('better', 3)], true)).toEqual([]);
});
