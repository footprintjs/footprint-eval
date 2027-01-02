import { Agent, defineTool } from 'agentfootprint';
import { mock } from 'agentfootprint/providers';
import { describe, expect, it } from 'vitest';

import { saved } from '../../examples/saved.js';
import { cases as sites, runsOf } from '../../examples/siteAgent.js';
import { compareVersions, evaluate, type Case, type Strategy } from '../index.js';
import { releaseRules } from './chart.js';
import { mayRelease } from './index.js';

const [good, hides] = [await runsOf('good'), await runsOf('hides')];
const five = <One>(some: readonly One[]): readonly One[] => Array.from({ length: 5 }, () => some).flat();
/** Copies under other names, because the same run is only counted once. */
const again = (runs: readonly unknown[], name: string): readonly unknown[] => runs.map((run, at) => JSON.parse(JSON.stringify(run).replaceAll(/"runId":"([^"]*)"/g, `"runId":"$1-${name}${String(at)}"`)) as unknown);
const [old, same, worse] = [again(five(good), 'old'), again(five(good), 'same'), again(five(hides), 'worse')];
const short: Strategy = { name: 'short', sameEveryTime: true, judge: ({ answer }) => ({ verdict: answer.length < 25 ? 'good' : 'bad', why: 'its length' }) };
const silent: Strategy = { name: 'silent', judge: () => ({ verdict: 'cannot tell', why: 'nobody knows' }) };
const breaks: Strategy = { name: 'breaks', judge: ({ question }) => { if (question.includes('Moon')) throw new Error('no power'); return { verdict: 'good', why: 'x' }; } };
const open: readonly Case[] = sites.map(({ id, question }) => ({ id, question, expect: { unknown: true } }));

describe('one version alone', () => {
  it('may go out when every answer is right', async () => expect(await mayRelease(await evaluate({ cases: sites, runs: good }))).toMatchObject({ isOk: true, why: [] }));
  it('may not with a wrong answer, and names the questions', async () =>
    expect(await mayRelease(await evaluate({ cases: sites, runs: hides }))).toMatchObject({ isOk: false, why: ['2 questions got a wrong answer, or an error instead of one: east, west'] }));
  it('may not when a question was never asked, or a file cannot be read', async () => {
    const { isOk, why } = await mayRelease(await evaluate({ cases: sites, runs: [...good.slice(1), { no: 'recording' }] }));
    expect(isOk).toBe(false);
    expect(why).toEqual([expect.stringMatching(/^1 question could not be judged in every run: north: /), expect.stringMatching(/^1 file could not be read: file 5: /)]);
    const mute = structuredClone(good[0]) as { recording: { events: { type: string; payload: Record<string, unknown> }[] } };
    for (const { type, payload } of mute.recording.events) if (type === 'agentfootprint.agent.turn_start') delete payload['userPrompt'];
    expect((await mayRelease(await evaluate({ cases: sites, runs: [...good, mute] }))).why).toEqual([`1 file could not be read: file ${String(good.length + 1)}: no question is recorded`]);
  });
  it('is not held back by a second copy of a run', async () => expect((await mayRelease(await evaluate({ cases: sites, runs: [...good, good[0]] }))).isOk).toBe(true));
});

describe('a yes has to be earned', () => {
  it('never says yes when nobody knows a single answer, unless a column you asked for spoke', async () => {
    const found = await evaluate({ cases: open, runs: good, strategies: [short] });
    expect(await mayRelease(found)).toMatchObject({ isOk: false, why: ['no answer was judged, so nothing speaks for it either'] });
    expect(await mayRelease(found, { columns: ['honesty'] })).toMatchObject({ isOk: true });
    expect(await mayRelease(found, { columns: ['short'] })).toMatchObject({ isOk: false, why: ['short objects to 1 question: moon'] });
  });
  it('says no when a column you asked for stays silent, or breaks down', async () => {
    const found = await evaluate({ cases: sites, runs: good, strategies: [silent, breaks] });
    expect((await mayRelease(found)).isOk).toBe(true);
    expect((await mayRelease(found, { columns: ['silent', 'breaks'] })).why).toEqual(['silent said nothing about any answer; breaks broke down in 1 run']);
  });
});

describe('against the old version', () => {
  it('may go out when nothing changed', async () => expect(await mayRelease(await compareVersions({ cases: sites, before: old, after: same }), { columns: ['honesty'] })).toMatchObject({ isOk: true, why: [] }));
  it('may not when a question broke', async () => {
    const found = await compareVersions({ cases: sites, before: old, after: worse });
    expect((await mayRelease(found)).why).toEqual(['2 questions broke: east, west']);
  });
  it('says when luck could explain it, and leaves that to you', async () => {
    const found = await compareVersions({ cases: sites, before: good, after: again(hides, 'x') });
    expect((await mayRelease(found)).why).toEqual(['2 questions broke: east (may be chance), west (may be chance)']);
  });
  it('is not held back by what was wrong before, but by what is wrong and could not be judged before', async () => {
    expect((await mayRelease(await compareVersions({ cases: sites, before: hides, after: again(hides, 'x') }))).isOk).toBe(true);
    const unseen = hides.filter((run) => !JSON.stringify(run).includes('How hot is East?'));
    expect((await mayRelease(await compareVersions({ cases: sites, before: unseen, after: again(hides, 'x') }))).why).toEqual(['1 question got a wrong answer, or an error instead of one: east']);
  });
  it('may not when a column got worse, or objects where the old version was not judged', async () => {
    const longer: Strategy = { name: 'kind', sameEveryTime: true, judge: ({ runId }) => ({ verdict: runId.includes('worse') ? 'bad' : 'good', why: 'x' }) };
    const new_: Strategy = { name: 'new', sameEveryTime: true, judge: ({ runId }) => ({ verdict: runId.includes('worse') ? 'bad' : 'cannot tell', why: 'x' }) };
    const found = await compareVersions({ cases: sites.slice(0, 1), before: old, after: worse, strategies: [longer, new_] });
    expect((await mayRelease(found)).isOk).toBe(true);
    expect((await mayRelease(found, { columns: ['kind', 'new'] })).why).toEqual(['kind got worse in 1 question: north; new got worse in 1 question: north']);
  });
});

describe('it says no where a yes would hide something', () => {
  const [north, asked] = [open.slice(0, 1), sites[0]!.question];
  /** Built like the agent of the examples, or these files would pass for another version. */
  const readSite = defineTool({ name: 'read_site', description: 'Read the heat of one site', inputSchema: { type: 'object', properties: {} }, execute: () => 'x' });
  const failing = { ...mock({ replies: [] }), complete: () => Promise.reject(new Error('no power')), stream: undefined } as never;
  const crash = async (many: number, question = asked): Promise<readonly unknown[]> => Promise.all(Array.from({ length: many }, () => saved(Agent.create({ provider: failing, model: 'scripted' }).system('Answer from the tools.').tool(readSite).build(), question)));
  const fine = (many: number, name: string): readonly unknown[] => again(Array.from({ length: many }, () => good[0]), name);
  const mapped = (run: unknown, change: (event: { type: string; payload: Record<string, unknown> }) => void): unknown => {
    const copy = structuredClone(run) as { recording: { events: { type: string; payload: Record<string, unknown> }[] } };
    copy.recording.events.forEach(change);
    return copy;
  };
  const stopped = (run: unknown): unknown => mapped(run, ({ type, payload }) => { if (type === 'agentfootprint.agent.turn_end') payload['stoppedEarly'] = { why: 'limit' }; });
  const toolFailed = (run: unknown): unknown => mapped(run, ({ type, payload }) => { if (type === 'agentfootprint.stream.tool_end') payload['error'] = true; });
  const column = { columns: ['honesty'] };

  it('an open question on which the agent was stopped early', async () =>
    expect((await mayRelease(await evaluate({ cases: north, runs: [stopped(good[0])] }), column)).why).toContain('1 question could not be judged in every run: north: the agent was stopped before it was done'));
  it('an open question that crashes more often than before, although it crashed before too', async () => {
    const found = await compareVersions({ cases: north, before: [...fine(9, 'a'), ...(await crash(1))], after: [...fine(1, 'b'), ...(await crash(9))] });
    expect((await mayRelease(found, column)).why).toEqual(['1 question crashed more often than before: north']);
    const back = await compareVersions({ cases: north, before: await crash(2), after: fine(2, 'c') });
    expect((await mayRelease(back, column)).isOk).toBe(true);
  });
  it('an open question that nobody asked before, and that crashes', async () => {
    const found = await compareVersions({ cases: open.slice(0, 2), before: [good[1]], after: [again([good[1]], 'x')[0], ...fine(1, 'y'), ...(await crash(1))] });
    // There is no old run that luck could have made better.
    expect((await mayRelease(found, column)).why).toEqual(['1 question crashed more often than before: north']);
  });
  it('open questions that crash now, also when as many stopped crashing', async () => {
    const questions = Array.from({ length: 10 }, (_, at) => `Question ${String(at)}?`);
    const cases: readonly Case[] = questions.map((question, at) => ({ id: `q${String(at)}`, question, expect: { unknown: true } }));
    const answers = async (some: readonly string[]) => Promise.all(some.map((question) => saved(Agent.create({ provider: mock({ replies: [{ content: 'Yes.' }] }), model: 'scripted' }).build(), question)));
    const crashes = async (some: readonly string[]) => (await Promise.all(some.map((question) => crash(1, question)))).flat();
    const [first, last] = [questions.slice(0, 5), questions.slice(5)];
    const after = [...(await crashes(first)), ...(await answers(last))];
    const whyOf = async (before: readonly unknown[]) => (await mayRelease(await compareVersions({ cases, before, after }))).why.join();
    expect(await whyOf([...(await answers(first)), ...(await answers(last))])).toContain('5 questions crashed more often than before: q0 (may be chance), q1');
    expect(await whyOf([...(await answers(first)), ...(await crashes(last))])).toContain('5 questions crashed more often than before: q0 (may be chance), q1');
  });
  it('a question with a known answer that crashes now, and says it once', async () =>
    expect((await mayRelease(await compareVersions({ cases: sites.slice(0, 1), before: fine(1, 'd'), after: await crash(1) }))).why).toEqual(['no answer was judged, so nothing speaks for it either', '1 question broke: north (may be chance)']));
  it('crashes and nothing else', async () =>
    expect((await mayRelease(await compareVersions({ cases: north, before: await crash(2), after: await crash(2) }))).why).toEqual(['no answer was judged, so nothing speaks for it either']));
  it('a run that cannot be judged beside a wrong one', async () => {
    const wrong = again([hides[2]], 'w');
    const found = await compareVersions({ cases: [sites[2]!], before: wrong, after: [...again([hides[2]], 'v'), ...again([toolFailed(good[2])], 'u')] });
    expect(found.after.cases[0]!.result).toBe('wrong');
    expect((await mayRelease(found)).why).toEqual([expect.stringMatching(/^1 question could not be judged in every run: east: read_site did not/)]);
  });
});

describe('it refuses what could never stop anything', () => {
  it('a column that is not there', async () => await expect(mayRelease(await evaluate({ cases: sites, runs: good }), { columns: ['honest'] })).rejects.toThrow('there is no column "honest". There is: honesty'));
  it('a word that means nothing', async () => await expect(mayRelease(await evaluate({ cases: sites, runs: good }), { column: ['honesty'] } as never)).rejects.toThrow('"column" means nothing here. There is: columns'));
});

it('tells how it decided, and every rule that spoke', async () => {
  const { steps } = await mayRelease(await evaluate({ cases: sites, runs: [...hides.slice(1)] }));
  const story = steps.join('\n');
  for (const words of ['Count what speaks against it', 'a question got a wrong answer', 'a run could not be judged', 'Say yes or no']) expect(story).toContain(words);
});
it('has no rule without a test above, in earned.test.ts or in mixedUp.test.ts', () => expect(releaseRules.map(({ then }) => then)).toEqual(['nothing-judged', 'mixed-up', 'broke', 'crashes', 'wrong', 'not-judged', 'old-not-judged', 'not-read', 'column-objects', 'column-silent']));
