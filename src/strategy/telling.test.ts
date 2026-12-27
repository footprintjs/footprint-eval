import { expect, it, vi } from 'vitest';

import { admitStrategies, ask, telling, withoutSteps, type Look, type Strategy } from './index.js';

const look = { question: 'East?', answer: '38115' } as Look;
const good = { verdict: 'good', why: 'so' } as const;
const admitted = (one: Strategy) => admitStrategies([one], 1)[0]!;

it('keeps the steps in their order, also after the strategies were checked', async () => {
  const one = { name: 'x', judge: telling((_, tell) => { tell?.('first'); tell?.('second'); return good; }) };
  for (const strategy of [one, admitted(one), admitted({ ...one, name: 'x' })]) expect(await ask(strategy, look)).toMatchObject({ verdict: 'good', steps: ['first', 'second'] });
});
it('keeps them when it fails afterwards, but not what is told after the verdict', async () => {
  let later: ((step: string) => void) | undefined;
  const cell = await ask({ name: 'x', judge: telling((_, tell) => { later = tell; tell?.('asked'); throw new Error('no key'); }) }, look);
  later!('too late');
  expect(cell).toMatchObject({ failed: true, steps: ['asked'] });
});
it('has no steps when nothing was told', async () => expect(await ask({ name: 'x', judge: telling(() => good) }, look)).not.toHaveProperty('steps'));
it('a strategy of your own is asked with the look alone, as always, also when it was made out of one that tells', async () => {
  const judge = vi.fn((..._: unknown[]) => good);
  const tells = { name: 'x', judge: telling(() => good) };
  for (const one of [{ name: 'x', judge }, admitted({ name: 'x', judge }), admitted({ ...tells, judge })]) await ask(one, look);
  expect(judge.mock.calls).toEqual([[look], [look], [look]]);
});
it('the cell for the report is without them', () => expect(withoutSteps({ column: 'x', word: 'good', ...good, steps: ['first'] })).toEqual({ column: 'x', word: 'good', ...good }));
