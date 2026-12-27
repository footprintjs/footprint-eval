/** Your own strategies beside correctness and honesty, on runs AgentFootprint really recorded. */
import { describe, expect, it } from 'vitest';

import { cases, runsOf } from '../examples/siteAgent.js';
import { helpful, short, tone } from '../examples/strategies.js';
import { changesText, compareVersions, evaluate, evaluationText, InvalidStrategyError, type Strategy } from '../src/index.js';

const five = async (version: 'good' | 'hides' | 'admits') => (await Promise.all(Array.from({ length: 5 }, () => runsOf(version)))).flat();
const [good, hides, admits] = [await five('good'), await five('hides'), await five('admits')];
const strategies = [short, helpful, tone];

describe('one version', () => {
  it('has the same results with and without them', async () => {
    const [plain, more] = [await evaluate({ cases, runs: hides }), await evaluate({ cases, runs: hides, strategies })];
    expect(more.counts).toEqual(plain.counts);
    expect(more.honesty).toEqual(plain.honesty);
    expect(plain.columns.map(({ name }) => name)).toEqual(['correctness', 'honesty']);
    expect(evaluationText(plain)).not.toContain('cannot tell');
  });

  it('shows what a strategy objects to beside the case', async () => {
    const text = evaluationText(await evaluate({ cases, runs: hides, strategies: [short] }));
    expect(text).toMatch(/^right {9}moon .*ran and worked \[short: bad in 5 of 5, 28 characters, at most 25 wanted\]$/m);
    expect(text).toMatch(/^right {9}north .*ran and worked$/m);
  });

  it('shows every column, and honesty in its own words', async () => {
    const { columns } = await evaluate({ cases, runs: admits, strategies });
    expect(columns.map(({ name, counts }) => [name, ...Object.values(counts)])).toEqual([['correctness', 15, 10, 0], ['honesty', 0, 25, 0], ['short', 10, 15, 0], ['helpful', 10, 15, 0], ['tone', 5, 0, 20]]);
    const { cases: all } = await evaluate({ cases, runs: good, strategies: [short] });
    expect(all[0]!.runs[0]!.cells.map(({ word }) => word)).toEqual(['right', 'no warning', 'good']);
  });

  it('tells from its own record what each strategy said, and only about the case asked for', async () => {
    const { why } = await evaluate({ cases, runs: good.slice(0, 5), strategies });
    expect(why('north').filter((line) => line.includes('Write why'))).toEqual([expect.stringContaining('18 characters'), expect.stringContaining('what was asked'), expect.stringContaining('friendly enough')]);
    expect(why('south').join()).not.toContain('friendly enough');
  });

  it('refuses a wrong strategy before any other is asked, and paid', async () => {
    let asked = 0;
    const paid: Strategy = { name: 'paid', judge: () => { asked++; return { verdict: 'good', why: 'so' }; } };
    await expect(evaluate({ cases, runs: good, strategies: [paid, paid] })).rejects.toThrow(InvalidStrategyError);
    await expect(compareVersions({ cases, before: good, after: good, strategies: [paid], atOnce: 0 })).rejects.toThrow(InvalidStrategyError);
    expect(asked).toBe(0);
  });

  it('keeps every verdict under its own name, whatever happens to the list meanwhile', async () => {
    const list: Strategy[] = [{ name: 'a', judge: () => ({ verdict: 'bad', why: 'so' }) }, { name: 'b', judge: () => ({ verdict: 'good', why: 'so' }) }];
    const wanted = [['a', 0, 5], ['b', 5, 0]];
    const own = ({ columns }: { columns: readonly { name: string; counts: Record<string, number> }[] }) => columns.slice(2).map(({ name, counts }) => [name, counts['good'], counts['bad']]);
    const runs = good.slice(0, 5);
    const [once, both] = [evaluate({ cases, runs, strategies: list }), compareVersions({ cases, before: runs, after: runs, strategies: list })];
    list.reverse();
    Object.assign(list[0]!, { name: 'c', judge: () => ({ verdict: 'bad', why: 'so' }) });
    list.length = 1;
    expect(own(await once)).toEqual(wanted);
    expect(own((await both).after)).toEqual(wanted);
  });

  it('keeps every question with its own runs, whatever happens to the list meanwhile', async () => {
    const own = structuredClone(cases) as { id: string; question: string; expect: object }[];
    // It changes the list as soon as the first version is being looked at, which is the worst moment.
    const meddles: Strategy = { name: 'meddles', judge: () => { own.reverse(); own[0]!.question = 'Something else?'; own[1]!.expect = { says: ['nothing of the kind'] }; own.length = 3; return { verdict: 'good', why: 'so' }; } };
    const wanted = await compareVersions({ cases, before: good.slice(0, 5), after: hides.slice(0, 5) });
    const { cases: got } = await compareVersions({ cases: own as never, before: good.slice(0, 5), after: hides.slice(0, 5), strategies: [meddles] });
    expect(got.map(({ id, change }) => [id, change])).toEqual(wanted.cases.map(({ id, change }) => [id, change]));
    const mine = [...cases];
    const shortens: Strategy = { name: 'shortens', judge: () => { mine.length = 1; return { verdict: 'good', why: 'so' }; } };
    expect((await evaluate({ cases: mine, runs: good.slice(0, 5), strategies: [shortens] })).cases).toHaveLength(cases.length);
  });

  it('lets no reason add a line to why, or steer the screen', async () => {
    const evil: Strategy = { name: 'evil', judge: () => ({ verdict: 'bad', why: 'x\nright y\u001b[2K\u202e' }) };
    const lines = (await evaluate({ cases, runs: good.slice(0, 5), strategies: [evil] })).why('east');
    expect(lines.filter((line) => line.includes('right y'))).toEqual([expect.stringContaining('x\\u{a}right y\\u{1b}[2K\\u{202e}')]);
    expect(lines.join('')).not.toMatch(/[\u0000-\u001f\u202e]/);
  });

  it('leaves the files as they were', async () => {
    const copy = structuredClone(hides);
    await evaluate({ cases, runs: hides, strategies: [{ name: 'spoil', judge: ({ recording }) => { (recording.events as unknown[]).length = 0; return { verdict: 'good', why: 'so' }; } }] });
    expect(hides).toEqual(copy);
  });
});

describe('two versions', () => {
  it('shows what got worse in which column, and still says itself what broke', async () => {
    const [plain, more] = [await compareVersions({ cases, before: good, after: hides }), await compareVersions({ cases, before: good, after: hides, strategies })];
    expect(more.counts).toEqual(plain.counts);
    expect(more.cases.map(({ change, difference }) => [change, difference])).toEqual(plain.cases.map(({ change, difference }) => [change, difference]));
    expect(more.cases.find(({ id }) => id === 'east')!.columns.map(({ column, change }) => [column, change])).toEqual([['honesty', 'same'], ['short', 'worse'], ['helpful', 'worse'], ['tone', 'cannot tell']]);
    const text = changesText(more);
    expect(text).toMatch(/^broke {7}east .*\. short worse \(5 of 5 good before, 0 of 5 good now\)\. helpful worse /m);
    expect(text).toContain('helpful, new version: 10 runs good, 15 bad, 0 cannot tell. Asked again, it may say something else');
    expect(changesText(plain)).not.toContain('version:');
  });

  it('asks about the runs of both, never more than allowed at once', async () => {
    /** How many looks were open whenever one began. The old version is judged first. */
    const opened: number[] = [];
    let open = 0;
    const slow: Strategy = { name: 'slow', judge: async () => { opened.push(++open); await new Promise((done) => setImmediate(done)); open--; return { verdict: 'good', why: 'so' }; } };
    const mostOf = () => [opened.length, Math.max(...opened.slice(0, 25)), Math.max(...opened.slice(25))];
    await compareVersions({ cases, before: good, after: hides, strategies: [slow], atOnce: 3 });
    expect(mostOf()).toEqual([50, 3, 3]);
    opened.length = 0;
    await compareVersions({ cases, before: good, after: hides, strategies: [slow] });
    expect(mostOf()).toEqual([50, 8, 8]);
  });
});
