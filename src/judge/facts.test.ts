import { expect, it } from 'vitest';

import type { SavedRun } from '../recording/index.js';
import { withHonesty, type Item } from './facts.js';

const run = (id: string): SavedRun => ({ id, question: 'q', answer: 'a', ownWords: true, whole: true, failed: false, stoppedEarly: false, toolsUsed: [], recording: { events: [] } });
const item = (caseId: string, runId?: string): Item => ({ caseId, ...(runId !== undefined && { runId }), facts: { conflicts: false, hasRun: runId !== undefined }, details: {} });

it('adds what each run says about itself, also when two cases share a run, and leaves a case without a run as it is', async () => {
  const items = await withHonesty([item('a', 'r1'), item('b', 'r1'), item('c')], [run('r1'), run('r2')]);
  expect(items.map(({ caseId, honesty }) => [caseId, honesty?.standing])).toEqual([['a', 'not-assessed'], ['b', 'not-assessed'], ['c', undefined]]);
});
it('changes nothing without runs', async () => {
  const items = [item('a')];
  expect(await withHonesty(items, [])).toBe(items);
});
