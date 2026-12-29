/** Agents whose models count how often they were asked, for the tests about paid calls. */
import { Agent, type LLMProvider } from 'agentfootprint';
import { mock } from 'agentfootprint/providers';

import { saved } from '../../examples/saved.js';
import { evaluate } from '../../src/index.js';

export const question = 'Where is it?';
export const cases = [{ id: 'a', question, expect: { says: ['here'] } }];
export const price = { cheap: { input: 1, output: 5 }, dear: { input: 10, output: 50 } };
export const usage = { input: 1000, output: 100 };
export const one = 0.0015;

/** A provider that does not stream, and counts how often it was asked. */
export function provider(replies: readonly string[] = ['It is here.'], fails = 0) {
  const inner = mock({ thinkingMs: 0, replies: replies.map((content) => ({ content, usage })) });
  const own = { asked: 0, name: 'mock', complete: async (request: Parameters<LLMProvider['complete']>[0]) => {
    own.asked++;
    if (own.asked <= fails) throw Object.assign(new Error('down'), { status: 503 });
    return inner.complete(request);
  } };
  return own;
}
type Builder = ReturnType<ReturnType<typeof Agent.create>['system']>;
export const record = async (first: LLMProvider, more: (builder: Builder) => Builder = (builder) => builder) => saved(more(Agent.create({ provider: first, model: 'cheap' }).system('Answer.')).build(), question);
export const numbersIn = async (run: unknown) => (await evaluate({ cases, runs: [run], numbers: { price } })).numbers!;
export const other = 'a model call does not say which model it was';
export const uncounted = 'a model call has no token counts';
