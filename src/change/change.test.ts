import { FlowChartExecutor } from 'footprintjs';
import { expect, it } from 'vitest';

import { compare, mixed } from '../../test/support/versions.js';
import { judgeChart, type Verdicts } from '../judge/index.js';
import type { SavedRun } from '../recording/index.js';
import { whatChanged } from './index.js';

const cases = [{ id: 'a', question: 'a', expect: { says: ['yes'] } }];
async function judged(runs: readonly SavedRun[]) {
  const executor = new FlowChartExecutor(judgeChart({ cases, runs, refused: [] }));
  await executor.run();
  return (executor.getSnapshot().sharedState as { verdicts: Verdicts }).verdicts.cases[0]!;
}
/** So many right runs, wrong runs, and runs that show nothing. */
const side = (name: string, right: number, wrong: number, open: number): SavedRun[] => mixed(name, right, wrong + open).map((run, i) => (i < right + wrong ? run : { ...run, whole: false }));

it('says the same as the flowchart of the comparison, however the runs of both versions came out', async () => {
  const counts = [0, 1, 2].flatMap((right) => [0, 1, 2].flatMap((wrong) => [0, 1].map((open) => [right, wrong, open] as const)));
  const seen = new Set<string>();
  const pairs = counts.flatMap((old, i) => counts.map((now, j) => [old, now, (i * 7 + j) % 3 === 0] as const)).filter(([, , isTaken]) => isTaken);
  for (const [old, now] of pairs) {
    const [before, after] = [side('old', ...old), side('new', ...now)];
    const { cases: [one] } = await compare(before, after, cases);
    const change = whatChanged(await judged(before), await judged(after));
    expect([old, now, change]).toEqual([old, now, one!.change]);
    seen.add(change);
  }
  expect([...seen].sort()).toEqual(['broke', 'cannot tell', 'fixed', 'still right', 'still wrong']);
});
