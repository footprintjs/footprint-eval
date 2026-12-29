/** Models that AgentFootprint asks for itself, in runs that it really recorded: to choose a skill, or for a memory. */
import { Agent } from 'agentfootprint';
import { defineSkill, llmClassifier, skillGraph, type IntentScorer } from 'agentfootprint/context';
import { defineMemory, factPipeline, InMemoryStore, llmFactExtractor, MEMORY_STRATEGIES, MEMORY_TYPES } from 'agentfootprint/memory';
import { describe, expect, it } from 'vitest';

import { saved } from '../examples/saved.js';
import { pageTook } from '../src/dashboard/numbers.js';
import { numbersIn, one, provider, question, record, uncounted } from './support/paying.js';

describe('a paid call that is easy to miss', () => {
  const choosing = async (scorer: IntentScorer) => {
    const skill = (id: string) => defineSkill({ id, description: `Answers about ${id}`, body: `Answer about ${id}.` });
    const match = (id: string) => ({ match: { intent: `Asks about ${id}`, examples: [`Tell me about ${id}`] } });
    const graph = skillGraph().entry(skill('places'), match('places')).entry(skill('people'), match('people')).classify(scorer).build();
    return numbersIn(await record(provider(), (builder) => builder.skillGraph(graph)));
  };
  it('is a model that chooses the skill', async () => {
    const paid = provider(['places']);
    const numbers = await choosing(llmClassifier(paid, { model: 'dear' }));
    expect(paid.asked).toBeGreaterThan(0);
    expect(numbers.runs[0]!.steps).toMatchObject([{ kind: 'model', helps: 'skill' }, { kind: 'model', model: 'cheap' }]);
    expect(numbers).toMatchObject({ dollars: { together: expect.closeTo(one, 12), isAll: false }, notKnown: [{ what: uncounted, runs: 1 }, { what: 'a model was asked which skill fits, and it is not recorded how often', runs: 1 }] });
    expect(numbers.dollars).not.toHaveProperty('perRun');
    expect(numbers).not.toHaveProperty('modelCalls');
  });
  it('is your own way to choose the skill, because the recording does not say what it did', async () => {
    const numbers = await choosing({ name: 'my-own', score: (_, candidates) => candidates.map(({ id }) => ({ id, score: 1 })) });
    expect(numbers).toMatchObject({ dollars: { isAll: false }, notKnown: [{ what: expect.stringContaining('a skill was chosen in a way of your own'), runs: 1 }] });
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
    expect(numbers).toMatchObject({ dollars: { together: expect.closeTo(one, 12), isAll: false } });
    expect(numbers).not.toHaveProperty('modelCalls');
    expect(numbers.notKnown).toEqual([{ what: expect.stringContaining('facts were drawn out for a memory'), runs: 1 }]);
    // Two were asked, and the recording shows one.
    expect(pageTook(numbers.runs[0]!).sum).toMatch(/^[\d.]+ s, at least 1 model call, 0 tool calls, at least [\d.]+ dollars$/);
  });
});
