import type { LLMResponse } from 'agentfootprint/providers';
import { expect, it, vi } from 'vitest';

import { runChart } from '../running/index.js';
import { askChart, type AskParts } from './askChart.js';
import { keepFailure } from './failure.js';
import type { Said } from './lookChart.js';

const reply = (content: string): LLMResponse => ({ content, toolCalls: [], usage: { input: 1, output: 1 }, stopReason: 'stop' });
async function askWith(more: Partial<AskParts> = {}) {
  const [send, save, failure] = [vi.fn(async () => ({ reply: reply('{"why":"so","verdict":"good"}'), dollars: 0.5 })), vi.fn(), keepFailure()];
  const { state: { verdict } } = await runChart<Said>(askChart({ setAside: async () => ({ mostDollars: 1, fits: true }), send, save, orStop: failure.orStop, ...more }));
  return { verdict, sent: send.mock.calls.length, saved: save.mock.calls, failure };
}

it('sends, reads and saves', async () => expect(await askWith()).toMatchObject({ verdict: 'good', sent: 1, saved: [[{ verdict: 'good', why: 'so' }, 0.5]] }));
it.each<[string, unknown]>([['does not fit', { mostDollars: 1, fits: false }], ['is not known to fit', { mostDollars: 1 }]])('sends nothing that %s', async (_, set) =>
  expect(await askWith({ setAside: async () => set as never })).toMatchObject({ verdict: undefined, sent: 0, saved: [] }));
it('saves nothing when the reply is no verdict', async () => {
  const { saved, failure } = await askWith({ send: async () => ({ reply: reply('Lovely!'), dollars: 0.5 }) });
  expect(saved).toEqual([]);
  expect(failure.rethrow).toThrow('did not reply with a verdict');
});
it('is a failure when the verdict cannot be saved, because it would be paid for again', async () => {
  const { failure } = await askWith({ save: () => { throw new Error('disk full'); } });
  expect(failure.rethrow).toThrow('disk full');
});
