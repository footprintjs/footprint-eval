import { expect, it } from 'vitest';

import { takeTurns } from './turns.js';

const opinion = { verdict: 'good', why: 'so' } as const;

it('whoever asks the same meanwhile gets what the first one gets', async () => {
  const turns = takeTurns();
  const turn = turns.begin('a');
  const waits = [turns.ahead('a'), turns.ahead('a')];
  expect(turns.ahead('b')).toBeUndefined();
  turn.end(opinion);
  expect(await Promise.all(waits)).toEqual([opinion, opinion]);
});
it('also its error', async () => {
  const turns = takeTurns();
  const turn = turns.begin('a');
  const waits = turns.ahead('a');
  turn.fail(new Error('connection lost'));
  await expect(waits).rejects.toThrow('connection lost');
});
it.each(['end', 'fail'] as const)('a turn is over after "%s", so the same can be asked again', (close) => {
  const turns = takeTurns();
  turns.begin('a')[close](undefined);
  expect(turns.ahead('a')).toBeUndefined();
});
it('an error that nobody waits for does not stop the program', async () => {
  const unheard: unknown[] = [];
  const hear = (error: unknown) => unheard.push(error);
  process.on('unhandledRejection', hear);
  takeTurns().begin('a').fail(new Error('nobody waits'));
  await new Promise(setImmediate);
  process.off('unhandledRejection', hear);
  expect(unheard).toEqual([]);
});
