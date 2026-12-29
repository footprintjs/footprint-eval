/** The dashboard in a real Chrome, opened from disk and without a network. `npm run build` first. */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { cases, runsOf } from '../examples/siteAgent.js';
import { dashboardPage } from '../src/dashboard/index.js';
import { compareVersions, evaluate } from '../src/index.js';
import { chromePath, startChrome, type Tab } from './support/chrome.js';

const [before, after] = [await runsOf('good'), await runsOf('hides')];
const judged = async (runs: readonly unknown[]) => evaluate({ cases, runs, numbers: { price: { scripted: { input: 1, output: 5 } } } });

it.runIf(process.env['CI'])('Chrome is there, so that nothing below is left out in silence', () => expect(chromePath).toBeDefined());

describe.runIf(chromePath !== undefined)('in a real Chrome', () => {
  let chrome: Awaited<ReturnType<typeof startChrome>>;
  let folder = '';
  let tab: Tab;
  beforeAll(async () => {
    folder = mkdtempSync(join(tmpdir(), 'footprint-eval-dashboard-'));
    const path = join(folder, 'page.html');
    writeFileSync(path, dashboardPage({ versions: [{ name: 'Old', evaluation: await judged(before) }, { name: 'New', evaluation: await judged(after) }] }));
    chrome = await startChrome();
    tab = await (await chrome.person()).open(path);
  }, 30_000);
  afterAll(async () => {
    rmSync(folder, { recursive: true, force: true });
    await chrome?.stop();
  }, 30_000);
  /** The questions on the map, and those in the table below it. */
  const questions = async () => (await tab.run(`['.map', 'details table'].map((part) => ${JSON.stringify(cases.map(({ question }) => question))}.filter((question) => document.querySelector(part).textContent.includes(question)))`)) as string[][];

  it('shows only what got worse when the button is pressed, exactly what the comparison calls broken, and everything again', async () => {
    const { cases: all } = await compareVersions({ cases, before, after });
    const broke = cases.filter(({ id }) => all.find((one) => one.id === id)!.change === 'broke').map(({ question }) => question);
    expect(broke).toHaveLength(2);
    expect((await questions())[0]).toHaveLength(5);
    await tab.press('Old');
    await tab.press(`Only what got worse (${String(broke.length)})`);
    expect(await questions()).toEqual([broke, broke]);
    expect(await tab.pressed()).toContain('Only what got worse (2)');
    await tab.press('All (5)');
    expect((await questions()).map(({ length }) => length)).toEqual([5, 5]);
  });

  it('never shows an answer to a question that is not on the map', async () => {
    await tab.press('All (5)');
    // North did not get worse. Its tile is pressed first, and then it leaves the map.
    await tab.run(`[...document.querySelectorAll('details table button, details table tr')].find((one) => one.textContent.includes('How hot is North?')).click()`);
    await tab.until(`document.querySelector('aside h2').textContent.includes('North')`);
    await tab.press('Only what got worse (2)');
    await tab.until(`!document.querySelector('aside h2').textContent.includes('North')`);
    expect(await tab.run(`document.querySelector('aside h2').textContent`)).toMatch(/East|West/);
    expect(await tab.pressed()).toContain('New');
  });

  it('keeps the cost in sight when every number has a long word below it', async () => {
    await tab.run(`document.querySelectorAll('.numbers tbody tr:last-child td').forEach((cell) => { cell.innerHTML = '7,250<b class="word">fewer model calls in 11 of 12 questions</b>'; })`);
    expect(await tab.run(`document.querySelectorAll('.numbers .word').length`)).toBe(7);
    expect(await tab.run(`document.querySelector('.numbers table').getBoundingClientRect().width`)).toBeLessThan(1000);
  });

  it('opens the steps of a run, and asks the network for nothing', async () => {
    await tab.run(`document.querySelector('.steps summary').click()`);
    expect(await tab.run(`[...document.querySelectorAll('.steps li')].map((one) => one.querySelector('b').textContent)`)).toEqual(['model', 'read_site', 'model']);
    expect(await tab.text()).toContain('{"site":');
    expect([tab.asked().filter((url) => !url.startsWith('file:')), tab.faults()]).toEqual([[], []]);
  });
});
