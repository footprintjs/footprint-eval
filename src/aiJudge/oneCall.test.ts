import { expect, it } from 'vitest';

import { oneCallOn, purseWith } from './money.js';

it('counts the real cost, and closing again changes nothing', async () => {
  const purse = purseWith(1);
  const [one, other] = [oneCallOn(purse), oneCallOn(purse)];
  expect([await one.setAside(0.5), await other.setAside(0.5)]).toEqual([true, true]);
  one.close(0.1);
  one.close();
  one.close(0.3);
  expect(purse.spent()).toBeCloseTo(0.6, 10);
  other.close();
  expect(purse.spent()).toBeCloseTo(0.6, 10);
});
it('sets nothing aside when it could pass the limit, and then there is nothing to give back', async () => {
  const purse = purseWith(1);
  const call = oneCallOn(purse);
  expect(await call.setAside(1.1)).toBe(false);
  call.close();
  expect(purse.spent()).toBe(0);
});
