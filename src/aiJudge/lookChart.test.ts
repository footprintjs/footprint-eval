import { flowChart } from 'footprintjs';
import { expect, it, vi } from 'vitest';

import { runChart } from '../running/index.js';
import { keepFailure } from './failure.js';
import { lookChart, type Found, type LookParts, type Said } from './lookChart.js';

const asked = flowChart<Said>('Ask', (scope) => void Object.assign(scope, { verdict: 'bad', why: 'asked' }), 'ask').build();
async function lookWith(found: Found, more: Partial<LookParts> = {}) {
  const [findSaved, askChart] = [vi.fn(async () => found), vi.fn(async () => asked)];
  const { state: { verdict, why } } = await runChart<Said>(lookChart({ comparable: true, findSaved, askChart, orStop: keepFailure().orStop, ...more }));
  return { verdict, why, looked: findSaved.mock.calls.length, asked: askChart.mock.calls.length };
}

it('takes a saved verdict, and does not even load how to ask', async () =>
  expect(await lookWith({ opinion: { verdict: 'good', why: 'saved' }, sameNotSent: false })).toEqual({ verdict: 'good', why: 'saved', looked: 1, asked: 0 }));
it('asks when nothing is saved', async () => expect(await lookWith({ sameNotSent: false })).toEqual({ verdict: 'bad', why: 'asked', looked: 1, asked: 1 }));
it('does not ask what was just not sent, and ends without a verdict', async () => expect(await lookWith({ sameNotSent: true })).toEqual({ verdict: undefined, why: undefined, looked: 1, asked: 0 }));
it('cannot tell when there is nothing to compare with, and looks nowhere', async () =>
  expect(await lookWith({ sameNotSent: false }, { comparable: false })).toEqual({ verdict: 'cannot tell', why: 'the case does not say what the answer should say', looked: 0, asked: 0 }));
it('asks nobody when the saved verdict cannot be read, because that would be a new bill', async () =>
  expect(await lookWith({ sameNotSent: false }, { findSaved: async () => Promise.reject(new Error('unreadable')) })).toMatchObject({ verdict: undefined, asked: 0 }));
