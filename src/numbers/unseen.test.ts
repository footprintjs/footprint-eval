import { expect, it } from 'vitest';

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
it.each([['keyword', 0], ['embedding', 0], ['llm-classifier', 0], ['my-own', 1], ['classifier:x', 1]])('says that it is not recorded what your own way to choose a skill costs: %s', (scorer, count) => {
  const routed = { recording: { events: [{ type: 'agentfootprint.skill.turn_routed', payload: { scorer } }] } } as unknown as SavedRun;
  expect(unseenIn(routed).why).toHaveLength(count);
});
it.each([undefined, null, 'x', {}, { sharedState: null, subflowResults: 'x' }, flow(7, 'sf-memory-write-facts/load-facts-for-extract', 'my-own/extract-facts')])('finds nothing in %j', (snapshot) => expect(unseenIn(run(snapshot))).toEqual({ calls: 0, why: [] }));
