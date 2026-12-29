import { expect, it } from 'vitest';

import { admitPayer, type Payment } from './index.js';

class Refusal extends Error {}
const good: Payment = { provider: { name: 'p', complete: () => Promise.reject(new Error('not here')) }, model: 'm', price: { input: 2, output: 10 }, limit: 1 };
const admit = (more: object = {}) => admitPayer({ ...good, ...more }, { name: 'this one', does: 'speaks' }, Refusal);

it('gives back a copy, with what you left out', () => {
  const price = { input: 2, output: 10 };
  const admitted = admit({ price });
  price.input = 0;
  expect(admitted).toEqual({ ...good, maxTokens: 4_000 });
});
it.each<[object, string]>([
  [{ provider: undefined }, 'provider is a connection to a model'],
  [{ model: '' }, 'model is the name of the model that speaks'],
  [{ model: 'p' }, 'model must name the model itself, not only "p"'],
  [{ price: 5 }, 'price is needed for the limit'],
  [{ price: { input: 2, output: 10, cache: 1 } }, 'price has "cache", which means nothing here'],
  [{ price: { input: -1, output: 10 } }, 'price.input is a number of dollars per million tokens'],
  [{ price: { input: 2, output: 0.00001 } }, 'Is it the price of one token?'],
  [{ limit: Infinity }, 'limit is the most this one may spend'],
  [{ maxTokens: 0 }, 'maxTokens is a whole number from 1 up'],
])('refuses %j, with the kind of error of whoever asks', (wrong, why) => {
  expect(() => admit(wrong)).toThrow(Refusal);
  expect(() => admit(wrong)).toThrow(why);
});
