import { describe, expect, it } from 'vitest';

import type { SavedRun } from '../recording/index.js';
import { unseenIn } from './unseen.js';

type Told = readonly (readonly [type: string, payload?: object])[];
const run = (snapshot: unknown, events: Told = []) => ({ recording: { events: events.map(([type, payload = {}]) => ({ type: `agentfootprint.${type}`, payload })), snapshot } }) as unknown as SavedRun;
const none = { calls: 0, why: [] };

it('counts summaries of the conversation that asked a model, also in vain, and no others', () => {
  const compactions = [{ summarizerTokens: { input: 1 } }, { summarizerTokens: {} }, { refusals: [{ reason: 'inside-keep-window' }, { reason: 'summarizer-failed' }] }, { refusals: [{ reason: 'replacement-not-smaller' }] }, { strategy: 'sliding-window' }, null];
  expect(unseenIn(run({ sharedState: { compactions } }))).toEqual({ calls: 3, why: ['a summary of the conversation was asked for, and its tokens are not among the steps'] });
});
const flow = (...ids: unknown[]) => ({ subflowResults: { one: { treeContext: { history: ids.map((stageId) => ({ stageId })) } }, two: null } });
it.each(['final/sf-memory-write-facts/extract-facts', 'sf-memory-write-talk/extract-beats'])('says that it is not recorded who drew out the facts, nor how often a model was asked: %s', (stageId) => {
  expect(unseenIn(run(flow('call-llm', stageId)))).toEqual({ why: ['facts were drawn out for a memory, and it is not recorded whether a model was paid for that'] });
});

describe('the choice of a skill', () => {
  const [yours, classifier, often] = ['a skill was chosen in a way of your own, or that broke down, and it is not recorded whether a model was paid for that', 'a classifier was asked which skill fits, and its cost is not known', 'a model was asked which skill fits, and it is not recorded how often'];
  const scorers: readonly (readonly [string, object])[] = [['keyword', none], ['embedding', none], ['my-own', { why: [yours] }], ['my-keyword', { why: [yours] }], ['entry-scorer', { why: [yours] }], ['classifier', { calls: 0, why: [classifier] }], ['classifier:x', { calls: 0, why: [classifier] }], ['classifier:unavailable', { calls: 0, why: [classifier] }], ['classifiers', { why: [yours] }]];
  it.each([...scorers, ['llm-classifier', { why: [often] }]] as const)('has no known cost unless it asks no model: %s in an event', (scorer, unseen) => expect(unseenIn(run({}, [['skill.turn_routed', { scorer }], ['skill.turn_routed', { by: 'none' }]]))).toEqual(unseen));
  it('has no known number of calls when a model decided in the end', () => expect(unseenIn(run({}, [['skill.turn_routed', { scorer: 'keyword', decider: { model: 'm' } }]]))).toEqual({ why: [often] }));
  const picked = (entryScorer?: string) => run({ commitLog: [null, { stageId: 'seed' }, { stageId: 'pick-entry' }], sharedState: { entryScorer } });
  it.each(scorers)('has no known cost unless it asks no model: %s only in the state', (scorer, unseen) => {
    expect(unseenIn(picked(scorer))).toEqual(unseen);
    expect(unseenIn(run({ sharedState: { entryScorer: scorer } }))).toEqual(unseen);
  });
  it('is noticed when it broke down and left nothing but its stage', () => expect(unseenIn(picked())).toEqual({ why: [yours] }));
  it('is not known when the agent has skills and waited for a person, unless something tells it', () => {
    const [skills, went] = [['agent.run_configured', { skillGraph: {} }], ['pause.resume']] as const;
    expect(unseenIn(run({}, [skills, went]))).toEqual({ why: ['the agent waited for a person, and how its skill was chosen before that is not recorded'] });
    for (const told of [run({}, [skills]), run({}, [went]), run({}, [skills, ['skill.turn_routed'], went]), run({ sharedState: { entryScorer: 'keyword' } }, [skills, went])]) expect(unseenIn(told)).toEqual(none);
  });
});

it.each([
  ['tool_choice.picked', 'a classifier was asked which tool fits, and its cost is not known'], ['tool_choice.failed', 'a classifier was asked which tool fits, and its cost is not known'],
  ['findings.judged', 'a classifier judged what the tools gave, and its cost is not known'], ['findings.judge_failed', 'a classifier judged what the tools gave, and its cost is not known'],
])('says that nobody knows the cost of a classifier beside the tools: %s', (type, why) => expect(unseenIn(run({}, [[type]]))).toEqual({ calls: 0, why: [why] }));

describe('what the agent was built with', () => {
  const built = (agent: object, ...more: Told) => unseenIn(run({}, [['agent.run_configured', agent], ...more]));
  it.each(['sliding-window', 'token-budget', 'summarize-oldest'])('is enough to know that %s hides nothing', (window) => expect(built({ window })).toEqual(none));
  it('shows a way of your own to shorten the conversation', () => expect(built({ window: 'my-window' })).toEqual({ why: ['the conversation is shortened in a way of your own, and it is not recorded whether a model was paid for that'] }));
  it('shows a memory of your own', () => {
    expect(built({ memories: [{ id: 'a', strategy: 'window' }] })).toEqual(none);
    expect(built({ memories: [{ id: 'a', strategy: 'window' }, { id: 'b' }] })).toEqual({ why: ['the agent has a memory of your own, and it is not recorded whether a model was paid for that'] });
  });
  it('shows that the last round of a run without an end can be missing', () => {
    const whole = { reactMode: 'dynamic-whole-pass', window: 'summarize-oldest' };
    expect(built(whole)).toEqual({ why: ['the agent shortens long conversations, and the round in which it broke off is not recorded'] });
    for (const unseen of [built(whole, ['agent.turn_end']), built({ ...whole, reactMode: 'dynamic' }), built({ reactMode: whole.reactMode })]) expect(unseen).toEqual(none);
  });
});
it.each([undefined, null, 'x', {}, { sharedState: null, subflowResults: 'x' }, flow(7, 'sf-memory-write-facts/load-facts-for-extract', 'my-own/extract-facts')])('finds nothing in %j', (snapshot) => expect(unseenIn(run(snapshot))).toEqual(none));
