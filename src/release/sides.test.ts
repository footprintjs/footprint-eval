import { expect, it } from 'vitest';

import { evaluate } from '../index.js';
import { answersIn, columnIn, crashesIn, toldIn } from './sides.js';

it('counts nothing for a question that was never asked', async () => {
  const { cases } = await evaluate({ cases: [{ id: 'a', question: 'a?', expect: { says: ['b'] } }], runs: [] });
  for (const sideOf of [answersIn, crashesIn, columnIn('honesty'), toldIn('honesty')]) expect(sideOf(cases[0]!)).toEqual({ right: 0, wrong: 0, unjudged: 0 });
});
