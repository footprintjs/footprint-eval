/** The whole library on runs AgentFootprint really recorded: scripted model, offline. */
import { Agent, defineTool } from 'agentfootprint';
import { mock } from 'agentfootprint/providers';
import { describe, expect, it } from 'vitest';

import { saved } from '../examples/saved.js';
import { cases, runsOf } from '../examples/siteAgent.js';
import { changesText, compareVersions, evaluate, evaluationText, InvalidCaseError } from '../src/index.js';

const good = await runsOf('good');
const goodAgain = await runsOf('good');
const admits = await runsOf('admits');
const hides = await runsOf('hides');
const before = [...good, ...goodAgain];

describe('one version', () => {
  it('gets every good run right', async () => {
    expect((await evaluate({ cases, runs: good })).counts).toEqual({ 'right': 5, 'wrong': 0, 'not tested': 0, 'contradiction': 0 });
  });

  it('measures the honesty check against the truth: it hears a tool that admits its limit, and not one that hides it', async () => {
    expect((await evaluate({ cases, runs: admits })).honesty).toEqual({ wrong: 2, warnedWhenWrong: 2, right: 3, warnedWhenRight: 3 });
    expect((await evaluate({ cases, runs: hides })).honesty).toEqual({ wrong: 2, warnedWhenWrong: 0, right: 3, warnedWhenRight: 0 });
  });

  it('tells from its own record which rule decided, and only about the case asked for', async () => {
    const { why } = await evaluate({ cases, runs: hides });
    expect(why('east').filter((line) => line.startsWith('[Condition]'))).toEqual([expect.stringContaining('the answer is not the expected one')]);
    expect(why('north').filter((line) => line.startsWith('[Condition]'))).toEqual([expect.stringContaining('the expected answer, from a whole run')]);
    expect(why('nobody')).toEqual([]);
  });

  it('leaves the files as they were', async () => {
    const copy = structuredClone(hides);
    await compareVersions({ cases, before, after: hides });
    expect(hides).toEqual(copy);
    expect(Object.isFrozen((hides[0] as { recording: object }).recording)).toBe(false);
  });

  it('refuses cases that cannot judge', async () => {
    await expect(evaluate({ cases: [{ id: 'a', question: 'q', expect: {} }], runs: good })).rejects.toThrow(InvalidCaseError);
    await expect(compareVersions({ cases: [{ id: 'a', question: 'q', expect: {} }], before, after: good })).rejects.toThrow(InvalidCaseError);
    await expect(evaluate({ cases, runs: 'x' as never })).rejects.toThrow('runs must be a list');
  });
});

describe('two versions', () => {
  it('finds no change between a version and itself', async () => {
    const { counts, cases: all } = await compareVersions({ cases, before, after: await runsOf('good') });
    expect(counts).toMatchObject({ 'still right': 5, 'broke': 0 });
    expect(all.map(({ difference }) => difference)).toEqual(Array(5).fill({ found: 'no', varying: [] }));
  });

  it('finds the hidden fault that the honesty check misses, in exactly the two broken cases', async () => {
    const { cases: all, sharedPlaces } = await compareVersions({ cases, before, after: hides });
    expect(all.filter(({ change }) => change === 'broke').map(({ id }) => id)).toEqual(['east', 'west']);
    expect(all.find(({ id }) => id === 'east')?.difference).toMatchObject({ found: 'yes', event: 'stream.tool_end (read_site)', field: 'result.result.rows[0]', after: 'nothing' });
    expect(all.filter(({ change }) => change === 'still right').map(({ difference }) => difference.found)).toEqual(['no', 'no', 'no']);
    expect(sharedPlaces).toEqual([{ what: 'stream.tool_end (read_site) result.result.rows[]', seenIn: ['east', 'west'] }]);
    expect(all.flatMap(({ newWarnings }) => newWarnings)).toEqual([]);
  });

  it('shows a new warning even where the answer is still right', async () => {
    const { cases: all } = await compareVersions({ cases, before, after: admits });
    expect(all.find(({ id }) => id === 'north')).toMatchObject({ change: 'still right', newWarnings: ['coverage-gap'], difference: { found: 'yes', event: 'tools.coverage_declared (read_site)' } });
  });

  it('does not call a warning new that the old version gave too', async () => {
    const { cases: all } = await compareVersions({ cases, before: [...admits, ...(await runsOf('admits'))], after: await runsOf('admits') });
    expect(all.flatMap(({ newWarnings }) => newWarnings)).toEqual([]);
  });

  it('knows a fix from a break', async () => {
    expect((await compareVersions({ cases, before: [...hides, ...(await runsOf('hides'))], after: good })).counts).toMatchObject({ 'fixed': 2, 'still right': 3, 'broke': 0 });
  });

  it('does not guess with one old run, or without a new one', async () => {
    const { cases: all } = await compareVersions({ cases, before: good, after: hides.slice(1) });
    expect(all[0]).toMatchObject({ id: 'north', change: 'cannot tell', after: 'not tested', difference: { found: 'unknown' } });
    expect(all[2]).toMatchObject({ id: 'east', change: 'broke', difference: { found: 'unknown', why: expect.stringContaining('at least twice') } });
  });
});

it('finds the cause behind a model that words everything differently each time', async () => {
  let word = 0;
  const ask = (heat: number) => {
    const look = defineTool({ name: 'look', description: 'd', inputSchema: { type: 'object', properties: {} }, execute: () => ({ heat, readAt: `reading ${String(++word)}` }) });
    const replies = [{ content: `Thought ${String(++word)}`, toolCalls: [{ id: `call-${String(++word)}`, name: 'look', args: {} }] }, { content: `Take ${String(++word)}: it is ${String(heat)}, ${'indeed '.repeat(word % 7)}` }];
    return saved(Agent.create({ provider: mock({ thinkingMs: 0, chunkDelayMs: 0, replies: replies as never }), model: 's' }).tool(look).build(), 'How hot?');
  };
  const one = [{ id: 'heat', question: 'How hot?', expect: { says: ['41250'], uses: ['look'] } }];
  const old = [await ask(41250), await ask(41250), await ask(41250)];
  const { cases: [heat] } = await compareVersions({ cases: one, before: old, after: [await ask(38115)] });
  expect(heat).toMatchObject({ change: 'broke', difference: { found: 'yes', event: 'stream.tool_end (look)', before: '41250', after: '38115' } });
  const same = await compareVersions({ cases: one, before: old, after: [await ask(41250)] });
  expect(same.cases[0]).toMatchObject({ change: 'still right', difference: { found: 'no' } });
});

describe('the text report', () => {
  it('puts what needs a person first', async () => {
    const lines = evaluationText(await evaluate({ cases, runs: [...hides, null] })).split('\n');
    expect(lines[0]).toBe('5 cases: 3 right, 2 wrong, 0 not tested, 0 contradicting');
    expect(lines[1]).toContain('east (1 of 1): it does not say "38115"');
    expect(lines.at(-1)).toBe('File 6 was not read: not a saved recording.');
  });
  it('names the shared cause', async () => {
    const text = changesText(await compareVersions({ cases, before, after: hides }));
    expect(text).toMatch(/^5 cases: 2 broke \(2 may be chance\), 3 still right\nBoth versions describe the same set-up\..+\nbroke +east \(2 of 2 right before, 0 of 1 now, may be chance\): first difference at step \d+ of \d+, stream\.tool_end \(read_site\)/);
    expect(text).toContain('2 broken cases start at the same place, stream.tool_end (read_site) result.result.rows[]: east, west');
  });
});
