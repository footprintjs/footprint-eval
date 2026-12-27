import { expect, it } from 'vitest';

import { runsOf } from '../../examples/siteAgent.js';
import { readAll, type SavedRun } from '../recording/index.js';
import { withHonesty, type Item } from './facts.js';

const run = (id: string): SavedRun => ({ id, question: 'q', answer: 'a', ownWords: true, whole: true, failed: false, stoppedEarly: false, toolsUsed: [], recording: { events: [] } });
const item = (caseId: string, runId?: string): Item => ({ caseId, ...(runId !== undefined && { runId }), facts: { conflicts: false, hasRun: runId !== undefined }, details: {} });

it('adds what each run says about itself, also when two cases share a run, and leaves a case without a run as it is', async () => {
  const items = await withHonesty([item('a', 'r1'), item('b', 'r1'), item('c')], [run('r1'), run('r2')]);
  expect(items.map(({ caseId, honesty }) => [caseId, honesty?.standing])).toEqual([['a', 'not-assessed'], ['b', 'not-assessed'], ['c', undefined]]);
});
it('gives every run what its own record says, and not that of another', async () => {
  // The first run gives no reason to doubt its answer. The second one says that it did not read everything.
  const { runs } = readAll([(await runsOf('good'))[0], (await runsOf('admits'))[2]]);
  const [sure, unsure] = runs.map(({ id }) => id);
  const warned = async (...ids: string[]) => (await withHonesty(ids.map((id) => item(id, id)), runs)).map(({ honesty }) => honesty?.warns);
  expect(await warned(sure!, unsure!)).toEqual([false, true]);
  expect(await warned(unsure!, sure!)).toEqual([true, false]);
});
it('changes nothing without runs', async () => {
  const items = [item('a')];
  expect(await withHonesty(items, [])).toBe(items);
});
