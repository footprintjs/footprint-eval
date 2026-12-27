/** The dashboard on runs AgentFootprint really recorded: the page as it is written, and as it is drawn. `npm run build` first. */
import { readFileSync } from 'node:fs';

import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { VizTheme } from 'vizfootprint/ui/theme';

import { cases, runsOf } from '../examples/siteAgent.js';
import { short } from '../examples/strategies.js';
import { Drawing } from '../src/dashboard/app/Drawing.js';
import { OneCase } from '../src/dashboard/app/OneCase.js';
import { Report } from '../src/dashboard/app/Report.js';
import type { PageData } from '../src/dashboard/data.js';
import { dashboardPage } from '../src/dashboard/index.js';
import { layoutOf } from '../src/dashboard/layout.js';
import { mapOf } from '../src/dashboard/map.js';
import { evaluate, type Strategy } from '../src/index.js';

const evil = '</script><script>alert(1)</script><img src=x onerror=alert(1)>';
const loud: Strategy = { name: 'loud', judge: () => ({ verdict: 'bad', why: evil }) };
const versions = [
  { name: 'Good', evaluation: await evaluate({ cases, runs: await runsOf('good'), strategies: [short, loud] }) },
  { name: evil, evaluation: await evaluate({ cases, runs: await runsOf('hides'), strategies: [short, loud] }) },
];
const page = dashboardPage({ title: evil, versions });
const dataIn = (text: string): PageData => JSON.parse(text.split('<script type="application/json" id="data">')[1]!.split('</script>')[0]!);

describe('the page that is written', () => {
  it('holds everything it needs, and may load or send nothing', () => {
    expect(page).toContain("default-src 'none'");
    expect(page).not.toMatch(/<(link|iframe|img|script[^>]* src)/);
    expect(page.length).toBeGreaterThan(300_000);
  });
  it('lets nothing out of an answer, a name or a reason become part of it', () => {
    const program = readFileSync('dist/dashboard/app.js', 'utf8');
    const rest = page.replace(program, '');
    // One tag for the data and one for the program, however many are written in the words.
    expect([rest.match(/<script/g)!.length, rest.match(/<\/script/g)!.length]).toEqual([2, 2]);
    // Either of these inside the program would hide the end of its tag from a browser.
    expect(program).not.toMatch(/<\/script|<!--/);
    expect(page).toContain('<title>&#60;/script&#62;');
    expect(dataIn(page).versions[1]!.name).toBe(evil);
  });
  it('holds no recording and no expected answer', () => expect(page.slice(0, page.lastIndexOf('<script>'))).not.toMatch(/runtimeStageId|"expect"|"recording"/));
});

describe('the page that is drawn', () => {
  const drawn = (part: ReactElement): string => renderToStaticMarkup(createElement(VizTheme, null, part)).replace(/<\/?bdi>/g, '');
  const both = dataIn(page);
  const one = dataIn(dashboardPage({ versions: versions.slice(0, 1) }));
  it('opens on a wrong answer, in the version that gave it, and has the same in words', () => {
    const html = drawn(createElement(Report, { data: both }));
    expect(html).toMatch(/The answer of.*aria-pressed="false">Good<.*aria-pressed="true">&lt;\/script.*How hot is (East|West)\?.*There is no record for \1\..*✕ wrong.*– no warning.* as a table/s);
    expect(html).not.toContain('<script');
  });
  it('shows the runs that were objected to first, with their own numbers', () => {
    const cell = (verdict: 'good' | 'bad' | 'cannot tell') => ({ verdict, word: verdict, why: '' });
    const row = { id: 'a', question: 'a?', runs: [{ answer: 'x', cells: [cell('good')] }, { answer: 'y', cells: [cell('cannot tell')] }, { answer: 'z', cells: [cell('bad')] }] };
    expect(drawn(createElement(OneCase, { row, question: 'a?', columns: ['tone'], column: 0 })).match(/Run \d/g)).toEqual(['Run 3', 'Run 2', 'Run 1']);
  });
  it('has no choice when there is only one version', () => expect(drawn(createElement(Report, { data: one }))).not.toContain('The answer of'));

  /** The frame around the map draws nothing before it has been measured, which takes a browser. So this draws what is inside. */
  const mapped = (data: PageData): string => {
    const map = mapOf(data);
    const layout = layoutOf(700, { columns: data.columns.length, versions: data.versions.length, rows: map.rows.length, question: 20, name: 16 });
    return drawn(createElement(Drawing, { data, map, layout, chosen: { id: 'moon', column: 3, version: 0 }, choose: () => undefined }));
  };
  it('has a tile for every question in every version and column, one of them open', () => {
    const html = mapped(both);
    expect(html.match(/role="button"/g)).toHaveLength(5 * 2 * 4);
    expect(html.match(/tabindex="0"/g)).toHaveLength(1);
    expect(html).toContain('aria-label="Good, loud: bad. How hot is Moon?" aria-pressed="true"');
    expect(html).toContain('Good, loud: 100 % bad, 0 % cannot tell');
  });
  it('writes no 0 above runs that cannot be told, because it would read as praise', () => {
    const [version] = one.versions;
    const above = (bad: number, open: number) => mapped({ ...one, versions: [{ ...version!, runs: 5, counts: version!.counts.map(() => ({ 'good': 5 - bad - open, 'bad': bad, 'cannot tell': open })) }] }).match(/class="percent"[^>]*>[^<]*/g)!.map((text) => text.split('>')[1]);
    expect([above(0, 0)[0], above(0, 5)[0], above(1, 4)[0]]).toEqual(['0', '?', '20']);
  });
  it('names the columns instead of the versions when there is only one', () => {
    const html = mapped(one);
    expect(html.match(/role="button"/g)).toHaveLength(5 * 4);
    expect(html).toContain('aria-label="loud: bad. How hot is Moon?"');
  });
});
