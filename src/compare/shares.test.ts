import { describe, expect, it } from 'vitest';

import { compare, mixed, other, run } from '../../test/support/versions.js';
import type { SavedRun } from '../recording/index.js';

describe('a version that is not always right', () => {
  it.each([
    [[5, 0], [0, 5], 'broke', false],
    [[5, 0], [4, 1], 'broke', true],
    [[5, 0], [0, 1], 'broke', true],
    [[4, 1], [1, 4], 'broke', true],
    [[10, 0], [4, 6], 'broke', false],
    [[4, 1], [1, 0], 'fixed', true],
    [[0, 5], [5, 0], 'fixed', false],
    [[4, 1], [5, 0], 'fixed', true],
    [[2, 0], [5, 0], 'still right', undefined],
    [[4, 1], [4, 1], 'still wrong', undefined],
    [[2, 2], [1, 1], 'still wrong', undefined],
    [[0, 3], [0, 1], 'still wrong', undefined],
  ] as const)('%j (right, wrong) and then %j: %s, may be chance: %s', async (old, now, change, chance) => {
    const { cases: [a] } = await compare([...mixed('old', old[0], old[1]), ...other], [...mixed('new', now[0], now[1]), other[0]!]);
    expect(a).toMatchObject({ change, runs: { before: { right: old[0], wrong: old[1], notTested: 0 }, after: { right: now[0], wrong: now[1], notTested: 0 } } });
    expect(a?.mayBeChance).toBe(chance);
  });

  it('counts a run that shows nothing as neither right nor wrong', async () => {
    const now = [...mixed('new', 0, 5), run('new9', 'a', 'yes', 1, { stoppedEarly: true })];
    expect((await compare([...mixed('old', 5, 0), ...other], [...now, other[0]!])).cases[0]).toMatchObject({ change: 'broke', mayBeChance: false, runs: { after: { right: 0, wrong: 5, notTested: 1 } } });
    const nothing = (id: string) => run(id, 'a', 'yes', 1, { stoppedEarly: true });
    expect((await compare([...mixed('old', 4, 1), ...other], [...mixed('new', 4, 1), nothing('new9'), other[0]!])).cases[0]).toMatchObject({ change: 'still wrong' });
    expect((await compare([...mixed('old', 4, 1), nothing('old9'), ...other], [...mixed('new', 4, 1), other[0]!])).cases[0]).toMatchObject({ change: 'still wrong' });
  });

  it('is compared with a wrong new run when it broke, and with a right one when it was fixed', async () => {
    const difference = async (old: SavedRun[], now: SavedRun[]) => (await compare([...old, ...other], [...now, other[0]!])).cases[0]?.difference;
    expect(await difference(mixed('old', 5, 0), mixed('new', 4, 1))).toMatchObject({ found: 'yes', before: '"good"', after: '"bad"' });
    expect(await difference(mixed('old', 0, 5), mixed('new', 1, 4))).toMatchObject({ found: 'yes', before: '"bad"', after: '"good"' });
    // A fault that showed now and then before is no noise: the old right runs all agree.
    expect(await difference(mixed('old', 4, 1), mixed('new', 0, 5))).toMatchObject({ found: 'yes', before: '"good"', after: '"bad"' });
    expect(await difference(mixed('old', 1, 4), mixed('new', 5, 0))).toMatchObject({ found: 'yes', before: '"bad"', after: '"good"' });
    expect(await difference(mixed('old', 2, 2), mixed('new', 2, 2))).toEqual({ found: 'no', varying: [] });
  });

  it('says so when too few old runs came out the other way to tell noise', async () => {
    const difference = async (old: SavedRun[], now: SavedRun[]) => (await compare([...old, ...other], [...now, other[0]!])).cases[0]?.difference;
    expect(await difference(mixed('old', 1, 4), mixed('new', 0, 5))).toEqual({ found: 'unknown', why: 'only 1 old run was right here, and it takes two to tell noise from a change' });
    expect(await difference(mixed('old', 4, 1), mixed('new', 5, 0))).toEqual({ found: 'unknown', why: 'only 1 old run was wrong here, and it takes two to tell noise from a change' });
  });

  it.each([
    ['broke', [5, 0, 1], [0, 5, 0]],
    ['broke', [5, 0, 0], [4, 1, 1]],
    ['fixed', [0, 5, 1], [5, 0, 1]],
    ['still wrong', [4, 1, 1], [4, 1, 0]],
    // None is wrong, but "still right" has to be earned by every run.
    ['cannot tell', [5, 0, 0], [4, 0, 1]],
    ['cannot tell', [4, 0, 1], [5, 0, 0]],
    ['cannot tell', [5, 0, 0], [0, 0, 5]],
    ['cannot tell', [0, 5, 0], [0, 0, 5]],
    ['cannot tell', [0, 0, 5], [0, 5, 0]],
  ] as const)('%s: %j (right, wrong, not tested) and then %j', async (change, old, now) => {
    const runs = (side: string, [right, wrong, nothing]: readonly [number, number, number]) => [
      ...mixed(side, right, wrong),
      ...Array.from({ length: nothing }, (_, i) => run(`${side}-cut-${String(i)}`, 'a', 'yes', 1, { whole: false })),
    ];
    const { cases: [a] } = await compare([...runs('old', old), ...other], [...runs('new', now), other[0]!]);
    expect(a).toMatchObject({ change, runs: { before: { right: old[0], wrong: old[1], notTested: old[2] }, after: { right: now[0], wrong: now[1], notTested: now[2] } } });
  });

  it('does not count a run that does not exist', async () => {
    expect((await compare([...mixed('old', 5, 0), ...other], other)).cases[0]).toMatchObject({ change: 'cannot tell', runs: { after: { right: 0, wrong: 0, notTested: 0 } } });
  });
});
