/** What the dashboard shows of numbers, steps and old verdicts, on runs AgentFootprint really recorded. */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { VizTheme } from 'vizfootprint/ui/theme';

import { cases, runsOf } from '../examples/siteAgent.js';
import { Report } from '../src/dashboard/app/Report.js';
import { dataOf } from '../src/dashboard/data.js';
import { compareVersions, evaluate, type Strategy } from '../src/index.js';
import { FORMAT } from '../src/people/file.js';
import { helpful, peopleSaid } from '../src/people/index.js';
import { markOf, wordsOf } from '../src/people/marks.js';

const [good, hides, admits] = [await runsOf('good'), await runsOf('hides'), await runsOf('admits')];
const drawn = (versions: Parameters<typeof dataOf>[0]['versions']): string => renderToStaticMarkup(createElement(VizTheme, null, createElement(Report, { data: dataOf({ versions }) }))).replace(/<\/?bdi>/g, '');
const counted = async (runs: readonly unknown[], strategies: readonly Strategy[] = []) => evaluate({ cases, runs, strategies, numbers: { price: { scripted: { input: 1, output: 5 } } } });
// East is right in one of its two runs here, so it can still get worse.
const half = [...good, ...hides];
const mixed = { name: 'Mixed', evaluation: await counted(half) };
const [one, two, three] = [{ name: 'One', evaluation: await counted(good) }, { name: 'Two', evaluation: await counted(hides) }, { name: 'Three', evaluation: await counted(admits) }];

describe('only what got worse', () => {
  it('is exactly the questions that the comparison calls broken', async () => {
    for (const [before, after, versions] of [[good, hides, [one, two]], [hides, good, [two, one]], [good, good, [one, { ...one, name: 'Again' }]], [good, admits, [one, three]], [hides, admits, [two, three]], [half, hides, [mixed, two]]] as const) {
      const changes = await compareVersions({ cases, before, after });
      const { versions: [first, second] } = dataOf({ versions });
      expect([...second!.worse!].sort()).toEqual(changes.cases.filter(({ change }) => change === 'broke').map(({ id }) => id).sort());
      expect(first).not.toHaveProperty('worse');
    }
    expect(dataOf({ versions: [one, two] }).versions[1]!.worse).toHaveLength(2);
    // Both were wrong before already, which is not worse.
    expect(dataOf({ versions: [two, three] }).versions[1]!.worse).toEqual([]);
  });
  it('is one button for two versions, and one for each later version when there are more', () => {
    const buttons = (html: string) => [...html.matchAll(/<button type="button" aria-pressed="(?:true|false)"( disabled="")?>([^<]*\(\d+\))<\/button>/g)].map(([, off, name]) => `${name!}${off ? ' off' : ''}`);
    expect(buttons(drawn([one, two]))).toEqual(['All (5)', 'Only what got worse (2)']);
    expect(buttons(drawn([one, two, three]))).toEqual(['All (5)', 'Worse in Two (2)', 'Worse in Three (2)']);
    expect(buttons(drawn([one, { ...one, name: 'Again' }]))).toEqual(['All (5)', 'Only what got worse (0) off']);
    expect(buttons(drawn([one]))).toEqual([]);
  });
  it('leaves out a question that only one version was asked', () => {
    const { cases: all, ...rest } = one.evaluation;
    expect(dataOf({ versions: [{ name: 'Old', evaluation: { ...rest, cases: all.filter(({ id }) => id !== 'east') } }, two] }).versions[1]!.worse).toEqual(['west']);
  });
});

describe('numbers and steps', () => {
  it('stand above the map, and in the open run', () => {
    const html = drawn([one, two]);
    expect(html.indexOf('What it took')).toBeLessThan(html.indexOf('What was objected to'));
    expect(html).toMatch(/<summary>[\d.]+ s, 2 model calls, 1 tool call, at least [\d.]+ dollars<\/summary>/);
    expect(html).toMatch(/read_site<\/b> <span class="text">\{&quot;site&quot;:&quot;East&quot;\}/);
    expect(html).toContain('In 5 runs a model call has no token counts');
    expect(html).toContain('a run that broke off or was stopped counts like a usual one, or with what it had taken by then when that is more.');
    expect(html).toContain('every question only with itself');
  });
  it('are not there when nobody asked, and then the page holds no input of a tool', async () => {
    const plain = [{ name: 'One', evaluation: await evaluate({ cases, runs: good }) }, { name: 'Two', evaluation: await evaluate({ cases, runs: hides }) }];
    expect(drawn(plain)).not.toMatch(/What it took|<summary>[\d.]+ s/);
    expect(JSON.stringify(dataOf({ versions: plain }))).not.toMatch(/took|read_site \{/);
  });
  it('work from an evaluation that was kept in a file', () => expect(dataOf({ versions: [JSON.parse(JSON.stringify(one)), JSON.parse(JSON.stringify(two))] })).toEqual(dataOf({ versions: [one, two] })));
  it('let nothing in a tool’s input become part of the page', () => {
    const evil = '<img src=x onerror=alert(1)>';
    const { numbers, ...rest } = one.evaluation;
    const steps = [{ kind: 'tool' as const, tool: evil, input: { evil }, end: 'worked' as const }];
    expect(drawn([{ name: 'One', evaluation: { ...rest, numbers: { ...numbers!, runs: numbers!.runs.map((run) => ({ ...run, steps })) } } }])).not.toContain('<img');
  });
});

describe('two lines that were missing on the page', () => {
  const east = ['How hot is East?', 'East is at 38115.'] as const;
  const press = (question: string, answer: string, said: string) => ({ question: markOf(question), answer: markOf(question, answer), column: helpful.name, words: wordsOf(helpful), said });
  const file = { format: FORMAT, holds: 'verdicts', page: 'p', by: { id: 'Ana', name: 'Ana' }, savedAt: '2026-12-28T10:00:00.000Z', items: [press(...east, 'good')] };
  const judge: Strategy = { name: helpful.name, sameEveryTime: true, judge: () => ({ verdict: 'good', why: 'x' }) };
  const remarks = async (runs: readonly unknown[]) => dataOf({ versions: [{ name: 'One', evaluation: await counted(runs, [judge, (await peopleSaid([file]))(helpful)]) }] }).versions[0]!.remarks;

  it('say how often the judge says the same as your people', async () => {
    expect(await remarks(good)).toContain('helpful: the same as your people about 1 of 1 answer. Your people call none bad. Your people call 1 good, and it says the same about 1 of them. Not compared: 4 more answers without a verdict of your people.');
  });
  it('say in how many runs an old verdict did not count', async () => {
    // The new version answers something else, so what Ana said about the old answer is no verdict any more.
    expect((await remarks(hides)).join('\n')).toContain('In 1 run somebody judged only another answer to the same question, and that does not count');
    expect((await remarks(good)).join('\n')).not.toContain('does not count');
  });
});
