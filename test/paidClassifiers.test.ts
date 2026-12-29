/** Classifiers and other helpers that AgentFootprint asks without a step and without an event, in runs that it really recorded. */
import { Agent, defineTool } from 'agentfootprint';
import type { Classifier } from 'agentfootprint/classify';
import { defineSkill } from 'agentfootprint/context';
import { mock } from 'agentfootprint/providers';
import { classifierScorer, keywordScorer, skillGraph, type EntryScorer } from 'agentfootprint/skill-graph';
import { describe, expect, it } from 'vitest';

import { saved } from '../examples/saved.js';
import { numbersIn, one, provider, question, record, usage } from './support/paying.js';

/** Takes the first answer that is offered, or breaks down. It counts how often it was asked. */
function classifier(isDown = false) {
  const own = { asked: 0, name: 'paid', classify: (async ({ questions }) => {
    own.asked++;
    if (isDown) throw new Error('down');
    const answers = Object.entries(questions).map(([id, asked]) => {
      if (asked.type !== 'choice') return [id, { type: 'noul', noul: 0.9, confidence: 0.9 }];
      const keys = Object.keys(asked.criteria);
      return [id, { type: 'choice', choice: keys[0], probabilities: Object.fromEntries(keys.map((key, at) => [key, at === 0 ? 0.9 : 0.01])), confidence: 0.9 }];
    });
    return { model: 'dear', answers: Object.fromEntries(answers), latencyMs: 1 };
  }) as Classifier['classify'] };
  return own;
}
const notKnown = (what: string) => ({ dollars: { together: expect.closeTo(one, 12), isAll: false }, notKnown: [{ what: expect.stringContaining(what), runs: 1 }] });

describe('what chooses the skill at the start', () => {
  const skill = (id: string) => defineSkill({ id, description: `Answers about ${id}`, body: `Answer about ${id}.` });
  const choosing = async (scorer: EntryScorer) => numbersIn(await record(provider(), (builder) => builder.skillGraph(skillGraph().entry(skill('places')).entry(skill('people')).entryBy(scorer).build())));
  it('costs nothing when it only counts words', async () => expect(await choosing(keywordScorer())).toMatchObject({ dollars: { together: expect.closeTo(one, 12), isAll: true }, notKnown: [] }));
  it.each([false, true])('has no known cost when it is a classifier. Is it down: %s', async (isDown) => {
    const paid = classifier(isDown);
    expect(await choosing(classifierScorer(paid))).toMatchObject(notKnown('a classifier was asked which skill fits'));
    expect(paid.asked).toBe(1);
  });
  it.each([false, true])('has no known cost when it is your own. Does it break down: %s', async (breaks) => {
    let asked = 0;
    const own: EntryScorer = { name: 'my-own', score: async ({ candidates }) => {
      asked++;
      if (breaks) throw new Error('no');
      return { scorer: 'my-own', chosen: candidates[0]!.id, ranked: candidates.map(({ id }) => ({ id, score: 1, relevance: 1 })) };
    } };
    expect(await choosing(own)).toMatchObject(notKnown('a skill was chosen in a way of your own'));
    expect(asked).toBe(1);
  });
});

describe('a classifier beside the tools', () => {
  const tool = (name: string) => defineTool({ name, description: `Knows ${name}`, inputSchema: { type: 'object', properties: {} }, execute: () => 'here' });
  const agent = () => Agent.create({ provider: mock({ thinkingMs: 0, chunkDelayMs: 0, replies: [{ toolCalls: [{ id: '1', name: 'find', args: {} }], usage }, { content: 'It is here.', usage }] }), model: 'cheap' }).system('Use the tool.').tool(tool('find')).tool(tool('other'));
  const twice = (what: string) => ({ ...notKnown(what), modelCalls: 2, dollars: { together: expect.closeTo(2 * one, 12), isAll: false } });
  it('is not needed to know the cost', async () => expect(await numbersIn(await saved(agent().findings().build(), question))).toMatchObject({ dollars: { isAll: true }, notKnown: [] }));
  it.each([false, true])('has no known cost when it judges what they gave. Is it down: %s', async (isDown) => {
    const paid = classifier(isDown);
    expect(await numbersIn(await saved(agent().findings({ judge: paid }).build(), question))).toMatchObject(twice('a classifier judged what the tools gave'));
    expect(paid.asked).toBe(1);
  });
  it.each([false, true])('has no known cost when it chooses them. Is it down: %s', async (isDown) => {
    const paid = classifier(isDown);
    expect(await numbersIn(await saved(agent().toolChoice({ classifier: paid }).build(), question))).toMatchObject(twice('a classifier was asked which tool fits'));
    expect(paid.asked).toBe(2);
  });
});
