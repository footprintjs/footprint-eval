/** Paid calls that are easy to miss, in runs that AgentFootprint really recorded: the cost may be "not known", but never too low and called complete. */
import { Agent, defineTool, type LLMProvider } from 'agentfootprint';
import { defineMemory, factPipeline, InMemoryStore, llmFactExtractor, MEMORY_STRATEGIES, MEMORY_TYPES } from 'agentfootprint/memory';
import { mock } from 'agentfootprint/providers';
import { withFallback, withRetry } from 'agentfootprint/resilience';
import { describe, expect, it } from 'vitest';

import { saved } from '../examples/saved.js';
import { compareVersions, evaluate } from '../src/index.js';

const question = 'Where is it?';
const cases = [{ id: 'a', question, expect: { says: ['here'] } }];
const price = { cheap: { input: 1, output: 5 }, dear: { input: 10, output: 50 } };
const usage = { input: 1000, output: 100 };
const one = 0.0015;

/** A provider that does not stream, and counts how often it was asked. */
function provider(replies: readonly string[] = ['It is here.'], fails = 0) {
  const inner = mock({ thinkingMs: 0, replies: replies.map((content) => ({ content, usage })) });
  const own = { asked: 0, name: 'mock', complete: async (request: Parameters<LLMProvider['complete']>[0]) => {
    own.asked++;
    if (own.asked <= fails) throw Object.assign(new Error('down'), { status: 503 });
    return inner.complete(request);
  } };
  return own;
}
type Builder = ReturnType<ReturnType<typeof Agent.create>['system']>;
const record = async (first: LLMProvider, more: (builder: Builder) => Builder = (builder) => builder) => saved(more(Agent.create({ provider: first, model: 'cheap' }).system('Answer.')).build(), question);
const numbersIn = async (run: unknown) => (await evaluate({ cases, runs: [run], numbers: { price } })).numbers!;
const other = 'a model call does not say which model it was';
const uncounted = 'a model call has no token counts';

describe('a paid call that is easy to miss', () => {
  it('is known when nothing special happens', async () => expect(await numbersIn(await record(provider()))).toMatchObject({ modelCalls: 1, dollars: { together: expect.closeTo(one, 12), isAll: true }, notKnown: [] }));

  it('is a second try of the same provider', async () => {
    const shaky = provider(['It is here.'], 1);
    const numbers = await numbersIn(await record(withRetry(shaky, { initialDelayMs: 1 })));
    expect([shaky.asked, numbers.modelCalls]).toEqual([2, 2]);
    expect(numbers).toMatchObject({ dollars: { together: expect.closeTo(one, 12), isAll: false }, notKnown: [{ what: uncounted, runs: 1 }] });
    expect(numbers.runs[0]!.steps.map((step) => 'milliseconds' in step)).toEqual([false, false]);
  });

  it('is another provider that answered instead, whose price is not the one of the first', async () => {
    const numbers = await numbersIn(await record(withFallback(provider([], 9), provider())));
    expect(numbers).toMatchObject({ modelCalls: 2, dollars: { isAll: false }, notKnown: [{ what: uncounted, runs: 1 }, { what: other, runs: 1 }] });
    expect(numbers.dollars).not.toHaveProperty('perRun');
    expect(numbers.dollars).not.toHaveProperty('together');
  });

  it('is another model that a rule of the agent switched to', async () => {
    const [down, dear] = [provider([], 9), provider()];
    const run = await record(down, (builder) => builder.reliability({
      providers: [{ name: 'one', provider: down, model: 'cheap' }, { name: 'two', provider: dear, model: 'dear' }],
      postDecide: [{ when: ({ error }) => error !== undefined, then: 'retry-other', kind: 'down' }, { when: () => true, then: 'ok', kind: 'fine' }],
    }));
    const numbers = await numbersIn(run);
    expect(dear.asked).toBe(1);
    expect(numbers).toMatchObject({ modelCalls: 2, dollars: { isAll: false }, notKnown: [{ what: uncounted, runs: 1 }, { what: other, runs: 1 }] });
    expect(numbers.dollars).not.toHaveProperty('perRun');
  });

  const strict = async (replies: readonly string[]) => {
    const asked = provider(replies);
    const parser = { parse: (value: unknown) => { if (typeof (value as { at?: unknown }).at !== 'string') throw new Error('at is missing'); return value as { at: string }; }, description: 'an object with at' };
    const run = await saved(Agent.create({ provider: asked, model: 'cheap' }).system('Answer.').outputSchema(parser).reliability({ postDecide: [{ when: ({ errorKind }) => errorKind === 'schema-fail', then: 'retry', kind: 'schema' }, { when: () => true, then: 'ok', kind: 'fine' }] }).build(), question);
    return { run, asked };
  };
  it('is an answer that had the wrong form and was asked for again', async () => {
    const { run, asked } = await strict(['no', 'none', '{"at":"here"}']);
    const numbers = await numbersIn(run);
    expect([asked.asked, numbers.modelCalls]).toEqual([3, 3]);
    expect(numbers).toMatchObject({ dollars: { together: expect.closeTo(one, 12), isAll: false }, notKnown: [{ what: uncounted, runs: 1 }] });
  });
  it('is named as a needless call when only the new version makes it', async () => {
    const five = async (replies: readonly string[]) => { const runs: unknown[] = []; for (let at = 0; at < 5; at++) runs.push((await strict(replies)).run); return runs; };
    const { numbers } = await compareVersions({ cases, before: await five(['{"at":"here"}']), after: await five(['no', '{"at":"here"}']), numbers: { price } });
    expect(numbers!.find(({ what }) => what === 'modelCalls')).toMatchObject({ before: 1, after: 2, change: 'more', mayBeChance: false });
    expect(numbers!.find(({ what }) => what === 'dollars')).toMatchObject({ change: 'not known' });
  });

  it('is a summary for a memory, whose model and tokens are recorded', async () => {
    const paid = provider(['Short.']);
    const memory = defineMemory({ id: 'talk', type: MEMORY_TYPES.EPISODIC, strategy: { kind: MEMORY_STRATEGIES.SUMMARIZE, recent: 1, size: 4, llm: paid, model: 'dear' }, store: new InMemoryStore() });
    const long = 'It is here. '.repeat(40);
    const agent = Agent.create({ provider: provider(Array.from({ length: 9 }, () => long)), model: 'cheap' }).system('Answer.').memory(memory).build();
    const identity = { conversationId: 'c' };
    const run = agent.run.bind(agent);
    // The memory is shortened for the first time when it is full.
    agent.run = ((input: { message: string }) => run({ ...input, identity })) as typeof agent.run;
    let numbers = await numbersIn(await saved(agent, question));
    for (let at = 0; at < 5 && paid.asked === 0; at++) numbers = await numbersIn(await saved(agent, question));
    expect(paid.asked).toBe(1);
    expect(numbers.runs[0]!.steps).toMatchObject([{ kind: 'model', model: 'dear', helps: 'memory' }, { kind: 'model', model: 'cheap' }]);
    expect(numbers).toMatchObject({ modelCalls: 2, dollars: { together: expect.closeTo(one + 0.015, 12), isAll: true } });
  });

  it('is a memory that draws out facts, because the recording does not say who did', async () => {
    const paid = provider(['{"facts":[]}']);
    const store = new InMemoryStore();
    const usual = defineMemory({ id: 'facts', type: MEMORY_TYPES.SEMANTIC, strategy: { kind: MEMORY_STRATEGIES.EXTRACT, extractor: 'pattern' }, store });
    const facts = { ...usual, ...factPipeline({ store, extractor: llmFactExtractor({ provider: paid }) }) } as unknown as typeof usual;
    const numbers = await numbersIn(await record(provider(), (builder) => builder.memory(facts)));
    expect(paid.asked).toBe(1);
    expect(numbers).toMatchObject({ modelCalls: 1, dollars: { together: expect.closeTo(one, 12), isAll: false } });
    expect(numbers.notKnown).toEqual([{ what: expect.stringContaining('facts were drawn out for a memory'), runs: 1 }]);
  });
});

it('an agent that is stopped at its limit of steps does not look faster', async () => {
  const find = defineTool({ name: 'find', description: 'Find it', inputSchema: { type: 'object', properties: {} }, execute: () => 'here' });
  const version = async (maxIterations: number) => {
    const runs: unknown[] = [];
    for (let at = 0; at < 5; at++) {
      const replies = [...[0, 1, 2].map((id) => ({ toolCalls: [{ id: String(id), name: 'find', args: {} }], usage })), { content: 'It is here.', usage }];
      runs.push(await saved(Agent.create({ provider: mock({ thinkingMs: 0, chunkDelayMs: 0, replies }), model: 'cheap', maxIterations }).system('Use the tool.').tool(find).build(), question));
    }
    return runs;
  };
  const { numbers, after } = await compareVersions({ cases, before: await version(10), after: await version(2), numbers: { price } });
  expect(numbers!.map(({ change }) => change)).toEqual(Array.from({ length: 5 }, () => 'not known'));
  expect(after.numbers).toMatchObject({ notKnown: [{ what: 'the agent was stopped before it was done, so only the cost counts', runs: 5 }] });
});
