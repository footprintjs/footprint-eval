import type { LLMProvider, LLMRequest, LLMResponse } from 'agentfootprint/providers';
import { expect, it, vi } from 'vitest';

import { runChart } from '../running/index.js';
import { asking } from './asking.js';
import { keepFailure } from './failure.js';
import type { Said } from './lookChart.js';
import { oneCallOn, purseWith } from '../money/index.js';

async function askWith(usage: LLMResponse['usage'], limit = 1) {
  const sent: LLMRequest[] = [];
  const provider: LLMProvider = { name: 'pretended', complete: async (request) => { sent.push(request); return { content: '{"why":"so","verdict":"good"}', toolCalls: [], usage, stopReason: 'stop' }; } };
  const [purse, keep, count] = [purseWith(limit), vi.fn(), { calls: 0, alreadyKnown: 0, notAsked: 0 }];
  const settings = { provider, model: 'm-1', price: { input: 1, output: 10 }, limit, savedIn: '', maxTokens: 1_000 };
  const asked = { provider: 'pretended', model: 'm-1', instructions: 'the rules', message: 'the answer' };
  const { state } = await runChart<Said>(asking({ settings, purse, count, shelf: { find: () => undefined, keep }, turns: undefined as never }, { asked, about: { column: 'tone', question: 'q', answer: 'a' }, comparable: true }, oneCallOn(purse), keepFailure().orStop));
  return { sent, count, verdict: state.verdict, spent: purse.spent(), saved: keep.mock.calls[0]?.[2] as { dollars: unknown } | undefined };
}

it('sends the rules and the message, and saves the verdict with its real cost', async () => {
  const { sent, count, verdict, spent, saved } = await askWith({ input: 500, output: 100 });
  expect(sent).toMatchObject([{ model: 'm-1', maxTokens: 1_000, systemPrompt: 'the rules', messages: [{ role: 'user', content: 'the answer' }] }]);
  expect([count.calls, verdict, saved]).toEqual([1, 'good', { column: 'tone', question: 'q', answer: 'a', dollars: 0.0015 }]);
  expect(spent).toBeCloseTo(0.0015, 10);
});
it('without a receipt it says so instead of "0 dollars", and the most it could have cost stays counted', async () => {
  const { spent, saved } = await askWith({ input: 0, output: 0 });
  expect(saved!.dollars).toBe('no receipt');
  expect(spent).toBeGreaterThan(0.01);
});
it('sends nothing when the limit is too small', async () => expect(await askWith({ input: 1, output: 1 }, 0.001)).toMatchObject({ sent: [], count: { calls: 0 }, spent: 0, saved: undefined }));
