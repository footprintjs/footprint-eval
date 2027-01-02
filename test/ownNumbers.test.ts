/** A number of your own, from the strategy to what a person reads. */
import { readFileSync } from 'node:fs';

import { describe, expect, it, vi } from 'vitest';

import { cases, runsOf } from '../examples/siteAgent.js';
import { dataOf } from '../src/dashboard/data.js';
import { changesText, compareVersions, evaluate, evaluationText, mayRelease, type Strategy } from '../src/index.js';

const five = async (version: Parameters<typeof runsOf>[0]): Promise<readonly unknown[]> => (await Promise.all(Array.from({ length: 5 }, () => runsOf(version)))).flat();
const [good, hides] = [await five('good'), await five('hides')];
/** How long the answer is, in letters. */
const length: Strategy = { name: 'length', sameEveryTime: true, number: { unit: 'letters', better: 'less' }, judge: ({ answer }) => ({ verdict: 'cannot tell', why: 'it only counts', number: answer.length }) };
const silent: Strategy = { ...length, judge: () => ({ verdict: 'cannot tell', why: 'it only counts' }) };

describe('a number of your own', () => {
  it('stands in the report of one version, and every run keeps its own', async () => {
    const evaluation = await evaluate({ cases, runs: good, strategies: [length] });
    const [number] = evaluation.ownNumbers!;
    const all = evaluation.cases.flatMap(({ runs }) => runs.map(({ answer = '', cells }) => [answer.length, cells.at(-1)!.number]));
    expect(all.every(([is, said]) => is === said)).toBe(true);
    expect(number).toMatchObject({ name: 'length', unit: 'letters', better: 'less', runs: all.length, notKnown: 0, least: Math.min(...all.map(([is]) => is!)), most: Math.max(...all.map(([is]) => is!)) });
    expect(evaluationText(evaluation)).toMatch(new RegExp(`\\nlength: 0 runs good, 0 bad, ${String(all.length)} cannot tell\\. .+ letters on average, from ${String(number!.least)} to ${String(number!.most)}, in ${String(all.length)} runs$`));
    expect(dataOf({ versions: [{ name: 'new', evaluation }] }).columns).toContain('length');
  });
  it('is compared between two versions', async () => {
    const alone = await compareVersions({ cases, before: good, after: hides, strategies: [length] });
    expect(alone.ownNumbers).toEqual([expect.objectContaining({ name: 'length', before: expect.any(Number) as number, after: expect.any(Number) as number })]);
    expect([alone.before, alone.after].map(({ ownNumbers }) => ownNumbers!.length)).toEqual([1, 1]);
    const text = changesText(alone).split('\n');
    expect(text.filter((line) => line.startsWith('length, '))).toHaveLength(2);
    expect(text.filter((line) => line.startsWith('length: '))).toHaveLength(1);
  });
  it('shares the one time in 20 with every other number, those of the library too', async () => {
    const one = [cases.find(({ id }) => id === 'east')!];
    const asks = (runs: readonly unknown[]) => runs.filter((run) => JSON.stringify(run).includes(`"userPrompt":"${one[0]!.question}"`));
    const [before, after] = [asks(good), asks(hides)];
    const isClear = async (strategies: readonly Strategy[], numbers: boolean) => (await compareVersions({ cases: one, before, after, strategies, numbers })).ownNumbers![0]!.mayBeChance === false;
    // All five answers are longer now. Luck does that 2 times in 252: less than 1 in 20 shared by six, and more than shared by seven.
    expect([await isClear([length], false), await isClear([length], true), await isClear([length, { ...length, name: 'again' }], true)]).toEqual([true, true, false]);
  });
  it('and those of the library share it with yours', async () => {
    const one = [cases.find(({ id }) => id === 'east')!];
    /** The same five answers, of runs that took this long. */
    const slow = (runs: readonly unknown[], ms: number) => runs.map((run) => JSON.stringify(run)).filter((text) => text.includes(`"userPrompt":"${one[0]!.question}"`)).map((text, at): unknown => JSON.parse(text, (key, value: unknown) => (key === 'durationMs' ? ms + at : value)));
    const isClear = async (strategies: readonly Strategy[]) => (await compareVersions({ cases: one, before: slow(good, 1000), after: slow(good, 2000), strategies, numbers: true })).numbers!.find(({ what }) => what === 'seconds')!.mayBeChance === false;
    expect([await isClear([length]), await isClear([length, { ...length, name: 'again' }])]).toEqual([true, false]);
  });
  it('changes no result, no column and no release', async () => {
    const [counts, says] = [await compareVersions({ cases, before: good, after: hides, strategies: [length] }), await compareVersions({ cases, before: good, after: hides, strategies: [silent] })];
    const withoutNumbers = (one: typeof counts): unknown => JSON.parse(JSON.stringify(one, (key, value: unknown) => (key === 'number' || key === 'ownNumbers' ? undefined : value)));
    expect(withoutNumbers(counts)).toEqual(withoutNumbers(says));
    expect(await mayRelease(counts)).toEqual(await mayRelease(says));
  });
  it('is not known, and never 0, when the strategy gives none', async () => {
    const evaluation = await evaluate({ cases, runs: good, strategies: [silent] });
    expect(evaluation.ownNumbers).toEqual([{ name: 'length', unit: 'letters', better: 'less', runs: 0, notKnown: evaluation.cases.flatMap(({ runs }) => runs).length }]);
    expect(evaluationText(evaluation)).toMatch(/Its number is not known in \d+ runs/);
  });
  it('is absent when no strategy counts anything', async () => {
    const { number: _, ...plain } = silent;
    expect(await evaluate({ cases, runs: good, strategies: [plain] })).not.toHaveProperty('ownNumbers');
    const changes = await compareVersions({ cases, before: good, after: hides, strategies: [plain] });
    for (const one of [changes, changes.before, changes.after]) expect(one).not.toHaveProperty('ownNumbers');
  });
});

it('the guide shows what the free example prints', async () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
  await import('../examples/ownNumber.js');
  const printed = log.mock.calls.map(([text]) => String(text)).join('\n').split('\n');
  log.mockRestore();
  const [, section = ''] = readFileSync(new URL('../README.md', import.meta.url), 'utf8').split('### A number of your own\n');
  const quoted = [...section.split('\n### ')[0]!.matchAll(/^> (.+)$/gm)].map(([, line]) => line!);
  expect(quoted).toHaveLength(2);
  for (const line of quoted) expect(printed).toContain(line);
});
