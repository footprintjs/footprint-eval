import { describe, expect, it } from 'vitest';

import type { SavedRun } from '../recording/index.js';
import { unseenIn } from './unseen.js';

const run = (snapshot: unknown) => ({ recording: { events: [], snapshot } }) as unknown as SavedRun;

it('counts summaries of the conversation that asked a model, and no others', () => {
  const { calls, why } = unseenIn(run({ sharedState: { compactions: [{ summarizerTokens: { input: 1 } }, { summarizerTokens: {} }, { strategy: 'sliding-window' }, null] } }));
  expect([calls, why.length]).toEqual([2, 1]);
});
const flow = (...ids: unknown[]) => ({ subflowResults: { one: { treeContext: { history: ids.map((stageId) => ({ stageId })) } }, two: null } });
it.each(['final/sf-memory-write-facts/extract-facts', 'sf-memory-write-talk/extract-beats'])('says that it is not recorded who drew out the facts: %s', (stageId) => {
  expect(unseenIn(run(flow('call-llm', stageId)))).toEqual({ calls: 0, why: ['facts were drawn out for a memory, and it is not recorded whether a model was paid for that'] });
});
describe('the choice of a skill', () => {
  const [yours, classifier] = ['a skill was chosen in a way of your own, or that broke down, and it is not recorded whether a model was paid for that', 'a classifier was asked which skill fits, and its cost is not known'];
  const scorers: readonly (readonly [string, readonly string[]])[] = [['keyword', []], ['embedding', []], ['llm-classifier', []], ['my-own', [yours]], ['my-keyword', [yours]], ['entry-scorer', [yours]], ['classifier', [classifier]], ['classifier:x', [classifier]], ['classifier:unavailable', [classifier]], ['classifiers', [yours]]];
  it.each(scorers)('has no known cost unless it asks no model or is a step: %s in an event', (scorer, why) => {
    const events = [{ type: 'agentfootprint.skill.turn_routed', payload: { scorer } }, { type: 'agentfootprint.skill.turn_routed', payload: { by: 'none' } }];
    expect(unseenIn({ recording: { events } } as unknown as SavedRun)).toEqual({ calls: 0, why });
  });
  const picked = (entryScorer?: string) => run({ commitLog: [null, { stageId: 'seed' }, { stageId: 'pick-entry' }], sharedState: { entryScorer } });
  it.each(scorers)('has no known cost unless it asks no model or is a step: %s only in the state', (scorer, why) => expect(unseenIn(picked(scorer)).why).toEqual(why));
  it('is noticed when it broke down and left nothing but its stage', () => expect(unseenIn(picked()).why).toEqual([yours]));
});
it('says that nobody knows the cost of a classifier that chose tools or judged what they gave, also when it broke down', () => {
  const [tool, judged] = ['a classifier was asked which tool fits, and its cost is not known', 'a classifier judged what the tools gave, and its cost is not known'];
  for (const kind of ['pick', 'pick-error']) expect(unseenIn(run({ sharedState: { toolChoices: [{ kind, source: 'classifier' }, { kind: 'outcome' }] } })).why).toEqual([tool]);
  for (const kind of ['judgment', 'judgment-error']) expect(unseenIn(run({ sharedState: { findingsLedger: [{ kind: 'basis', source: 'model' }, { kind, source: 'judge' }] } })).why).toEqual([judged]);
  expect(unseenIn(run({ sharedState: { toolChoices: [{ kind: 'outcome' }], findingsLedger: [{ kind: 'basis', source: 'model' }] } })).why).toEqual([]);
});
it.each([undefined, null, 'x', {}, { sharedState: null, subflowResults: 'x' }, flow(7, 'sf-memory-write-facts/load-facts-for-extract', 'my-own/extract-facts')])('finds nothing in %j', (snapshot) => expect(unseenIn(run(snapshot))).toEqual({ calls: 0, why: [] }));
