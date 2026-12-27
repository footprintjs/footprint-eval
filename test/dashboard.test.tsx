/** The dashboard on runs AgentFootprint really recorded: the page as it is written, and as it is drawn. `npm run build` first. */
import { readFileSync } from 'node:fs';

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { VizTheme } from 'vizfootprint/ui/theme';

import { cases, runsOf } from '../examples/siteAgent.js';
import { short } from '../examples/strategies.js';
import { Report } from '../src/dashboard/app/Report.js';
import type { PageData } from '../src/dashboard/data.js';
import { dashboardPage } from '../src/dashboard/index.js';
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
  const drawn = (data: PageData): string => renderToStaticMarkup(createElement(VizTheme, null, createElement(Report, { data })));
  it('shows the choice, the bars, the answer and the matrix', () => {
    const html = drawn(dataIn(page));
    for (const text of ['correctness: objections per version', 'Good: 0%', 'How hot is Moon?', 'North is at 41250.', '– no warning', 'loud: 0 runs good, 5 bad']) expect(html.replace(/, bad/g, '').replaceAll('<bdi>', '').replaceAll('</bdi>', '')).toContain(text);
    expect(html).not.toContain('<script');
  });
  it('leaves out the choice when there is only one version', () => {
    const html = drawn(dataIn(dashboardPage({ versions: versions.slice(0, 1) })));
    expect(html).toContain('Objections in every column');
    expect(html).not.toContain('<nav');
  });
});
