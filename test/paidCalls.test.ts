/** Paid calls that are easy to miss, in runs that AgentFootprint really recorded: the cost may be "not known", but never too low and called complete. */
import { Agent, defineTool } from 'agentfootprint';
import { mock } from 'agentfootprint/providers';
import { withFallback, withRetry } from 'agentfootprint/resilience';
import { describe, expect, it } from 'vitest';

import { saved } from '../examples/saved.js';
import { compareVersions, evaluate } from '../src/index.js';
import { cases, numbersIn, one, other, price, provider, question, record, uncounted, usage } from './support/paying.js';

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

  it('is a file that could not be read', async () => {
    const good = await record(provider());
    const { numbers } = await evaluate({ cases, runs: [good, { format: 'something else' }, good], numbers: { price } });
    // The second copy of a run cost nothing.
    expect(numbers).toMatchObject({ dollars: { together: expect.closeTo(one, 12), isAll: false }, notKnown: [{ what: 'the file was not read, so nothing of it counts here', runs: 1 }] });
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
  // Not one new run got as far as an old one, and nobody knows what the rest would have taken. How long they took is up to the computer.
  expect(numbers!.filter(({ what }) => what !== 'seconds').map(({ change }) => change)).toEqual(Array.from({ length: 4 }, () => 'not known'));
  expect(after.numbers).toMatchObject({ notKnown: [{ what: 'the agent was stopped before it was done, and nobody knows what the rest would have taken', runs: 5 }] });
});
