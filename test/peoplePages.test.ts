/** The two pages for people in a real Chrome, opened from disk and without a network. `npm run build` first. */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { cases, runsOf } from '../examples/siteAgent.js';
import { evaluate } from '../src/index.js';
import { askForQuestions, askPeople, helpful, peopleSaid, questionsFrom, tone } from '../src/people/index.js';
import { chromePath, startChrome, type Browser, type Tab } from './support/chrome.js';

const runs = await runsOf('hides');

it.runIf(process.env['CI'])('Chrome is there, so that nothing below is left out in silence', () => expect(chromePath).toBeDefined());

describe.runIf(chromePath !== undefined)('in a real Chrome', () => {
  let chrome: Awaited<ReturnType<typeof startChrome>>;
  let [folder, both, one, questions] = ['', '', '', ''];
  beforeAll(async () => {
    folder = mkdtempSync(join(tmpdir(), 'footprint-eval-pages-'));
    const pages = { both: askPeople({ runs, ask: [helpful, tone] }), one: askPeople({ title: 'One column', runs, ask: [helpful] }), questions: askForQuestions() };
    [both, one, questions] = Object.entries(pages).map(([name, html]) => { const path = join(folder, `${name}.html`); writeFileSync(path, html); return path; }) as [string, string, string];
    chrome = await startChrome();
  }, 30_000);
  afterAll(async () => {
    rmSync(folder, { recursive: true, force: true });
    await chrome?.stop();
  }, 30_000);
  /** Opens a page and gets past the name. */
  const begin = async (browser: Browser, path: string, name = 'Ana', start = 'Start', before?: string): Promise<Tab> => {
    const tab = await browser.open(path, before);
    await tab.type('Your name', name);
    await tab.press(start);
    return tab;
  };
  const said = (content: unknown): readonly string[] => (content as { items: { said: string }[] }).items.map((item) => item.said);

  describe('the page for verdicts', () => {
    it('is used from the first press to the report, and asks the network for nothing', async () => {
      const ana = await chrome.person();
      const tab = await ana.open(one);
      await expect(tab.press('Start')).rejects.toThrow('cannot press Start');
      await tab.type('Your name', ' Ana ');
      await tab.press('Start');
      expect(await tab.text()).toContain('There is nothing to save yet.');
      for (const verdict of ['good', 'bad', 'cannot tell', 'Not my subject', 'good']) {
        await tab.press(verdict);
        expect(await tab.pressed()).toEqual([verdict]);
        await tab.press('Next');
        expect(await tab.run('document.activeElement.tagName')).toBe('H1');
      }
      expect(await tab.text()).toMatch(/The end\s+5 of 5 done\s+All done, thank you/);
      await tab.press('Save my verdicts');
      const [file, ...more] = await ana.saved(1);
      expect(more).toEqual([]);
      expect(await tab.text()).toContain(`Saved. Look for ${file!.name} in your downloads`);
      expect(file!.content).toMatchObject({ holds: 'verdicts', by: { name: 'Ana', id: expect.stringMatching(/^[0-9a-f]{32}\/ana$/) } });
      expect(said(file!.content)).toEqual(['good', 'bad', 'cannot tell', 'not my subject', 'good']);
      const evaluation = await evaluate({ cases, runs, strategies: [(await peopleSaid([file!.content]))(helpful)] });
      expect(evaluation.columns.at(-1)!.counts).toEqual({ 'good': 2, 'bad': 1, 'cannot tell': 2 });
      expect([tab.asked(), tab.faults()]).toEqual([[pathToFileURL(one).href], []]);
    });
    it('keeps every press when it is closed and opened again', async () => {
      const ana = await chrome.person();
      const first = await begin(ana, both);
      await first.press('good', 0);
      await first.press('bad', 1);
      await first.press('Next');
      await first.press('bad', 0);
      await first.close();
      const again = await ana.open(both);
      expect(await again.text()).toContain('1 of 5 done');
      await again.press('Go on as Ana');
      expect([await again.text(), await again.pressed()]).toEqual([expect.stringContaining('Answer 2 of 5'), ['bad']]);
      await again.press('Back');
      expect(await again.pressed()).toEqual(['good', 'bad']);
    });
    it('shows nobody what somebody else pressed at the same computer, and mixes nothing up', async () => {
      const shared = await chrome.person();
      const ana = await begin(shared, one);
      await ana.press('bad');
      await ana.press('Save my verdicts');
      await shared.saved(1);
      await ana.close();
      const ben = await shared.open(one);
      expect(await ben.pressed()).toEqual([]);
      await ben.type('Your name', 'Ben');
      expect(await ben.text()).toContain('0 of 5 done');
      await ben.press('Start');
      expect(await ben.pressed()).toEqual([]);
      await ben.press('good');
      await ben.press('Save my verdicts');
      const files = (await shared.saved(2)).map(({ content }) => content);
      expect(files.map(said)).toEqual([['bad'], ['good']]);
      expect((await peopleSaid(files)).names).toEqual(['Ana', 'Ben']);
      // Ana comes back, and finds what was hers.
      await ben.press('Rules');
      await ben.type('Your name', 'ana');
      await ben.press('Go on as ana');
      await ben.press('Back');
      expect(await ben.pressed()).toEqual(['bad']);
    });
    it('takes a press back, and “Not my subject” always does something', async () => {
      const tab = await begin(await chrome.person(), one);
      const steps = [['good', ['good']], ['Not my subject', ['Not my subject']], ['Not my subject', []], ['bad', ['bad']], ['bad', []]] as const;
      for (const [press, pressed] of steps) { await tab.press(press); expect(await tab.pressed()).toEqual(pressed); }
      expect(await tab.text()).toContain('0 of 5 done');
    });
    it('names every file after its time, and says so about the newest one', async () => {
      const ana = await chrome.person();
      const tab = await begin(ana, one);
      await tab.press('good');
      await tab.press('Save my verdicts');
      const [half] = await ana.saved(1);
      await tab.press('Next');
      await tab.press('bad');
      expect(await tab.text()).not.toContain('Saved.');
      // The time in the name goes by seconds.
      await tab.until(`new Date().getSeconds() !== ${String(new Date((half!.content as { savedAt: string }).savedAt).getSeconds())}`);
      await tab.press('Save my verdicts');
      const files = await ana.saved(2);
      expect(files.map(({ content }) => said(content))).toEqual([['good'], ['good', 'bad']]);
      expect(await tab.text()).toContain(`Look for ${files[1]!.name} in`);
    });
    it('saves everything when it is open twice, and shows the presses of both', async () => {
      const ana = await chrome.person();
      const [left, right] = [await begin(ana, one), await begin(ana, one)];
      await left.press('good');
      await right.until(`document.body.innerText.includes('1 of 5 done')`);
      for (const verdict of ['bad', 'bad', 'bad', 'bad']) { await right.press('Next'); await right.press(verdict); }
      await left.until(`document.body.innerText.includes('5 of 5 done')`);
      await left.press('Save my verdicts');
      const [file] = await ana.saved(1);
      expect(said(file!.content)).toEqual(['good', 'bad', 'bad', 'bad', 'bad']);
    });
    it.each([
      ['keeps nothing', `Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } });`],
      ['is full', `const put = Storage.prototype.setItem; Storage.prototype.setItem = function (key, text) { if (text.includes('good')) throw new Error('full'); put.call(this, key, text); };`],
    ])('says so when the browser %s, and still works', async (_, before) => {
      const ana = await chrome.person();
      const tab = await begin(ana, one, 'Ana', 'Start', before);
      await tab.press('good');
      expect([await tab.pressed(), await tab.text()]).toEqual([['good'], expect.stringContaining('This browser forgets everything when you close the page.')]);
      await tab.press('Next');
      await tab.press('bad');
      await tab.press('Save my verdicts');
      expect(said((await ana.saved(1))[0]!.content)).toEqual(['good', 'bad']);
      expect(tab.faults()).toEqual([]);
    });
    it('still knows what was pressed when it is opened again and the browser is full by then', async () => {
      const ana = await chrome.person();
      const first = await begin(ana, one);
      await first.press('good');
      await first.press('Save my verdicts');
      await first.close();
      const again = await ana.open(one, `Storage.prototype.setItem = () => { throw new Error('full'); };`);
      await again.press('Go on as Ana');
      await again.press('bad');
      await again.until(`document.body.innerText.includes('forgets everything')`);
      const [before] = await ana.saved(1);
      await again.until(`new Date().getSeconds() !== ${String(new Date((before!.content as { savedAt: string }).savedAt).getSeconds())}`);
      await again.press('Save my verdicts');
      const files = (await ana.saved(2)).map(({ content }) => content);
      expect(files.map(said)).toEqual([['good'], ['good', 'bad']]);
      expect((await peopleSaid(files)).names).toEqual(['Ana']);
    });
  });

  describe('the page for questions', () => {
    const [ask, answer, words] = ['A question from your work', 'What is the right answer?', 'Which words or numbers must be in it?'];
    const write = async (tab: Tab, question: string, right = 'Yes.'): Promise<void> => { await tab.type(ask, question); await tab.type(answer, right); await tab.press('Add this question'); };
    const list = async (tab: Tab): Promise<unknown> => tab.run(`[...document.querySelectorAll('.answer')].map((one) => one.textContent)`);
    it('is used from the first question to the list of proposals', async () => {
      const ana = await chrome.person();
      const tab = await begin(ana, questions);
      await tab.press('Add this question');
      expect(await tab.text()).toContain('Please write the question.');
      await tab.type(words, 'Berg\n\nVestmark');
      expect(await tab.text()).toContain('The question in the form is not on your list yet.');
      await write(tab, 'Who runs Vestmark?', 'Ms Berg does.');
      await write(tab, 'Is it open?');
      await tab.press('Save my questions');
      const [file] = await ana.saved(1);
      expect(questionsFrom([file!.content])).toEqual([{ id: 'Ana 2', by: 'Ana', question: 'Is it open?', rightAnswer: 'Yes.', says: [] }, { id: 'Ana 1', by: 'Ana', question: 'Who runs Vestmark?', rightAnswer: 'Ms Berg does.', says: ['Berg', 'Vestmark'] }]);
      expect([tab.asked(), tab.faults()]).toEqual([[pathToFileURL(questions).href], []]);
    });
    it('loses no question when one is changed and another one is added', async () => {
      const tab = await begin(await chrome.person(), questions);
      for (const question of ['First?', 'Second?']) await write(tab, question);
      await tab.press('Change', 0);
      expect(await list(tab)).toEqual(['First?', 'Second?']);
      await write(tab, 'First, but better?');
      expect(await list(tab)).toEqual(['Second?', 'First, but better?']);
      await write(tab, 'Third?');
      expect(await list(tab)).toEqual(['Second?', 'First, but better?', 'Third?']);
      // Somebody starts to change one, thinks better of it, and writes another one.
      await tab.press('Change', 0);
      for (const field of [ask, answer]) await tab.type(field, '');
      await write(tab, 'Fourth?');
      expect(await list(tab)).toEqual(['Second?', 'First, but better?', 'Third?', 'Fourth?']);
      await tab.press('Remove', 1);
      expect(await list(tab)).toEqual(['Second?', 'Third?', 'Fourth?']);
    });
    it('keeps the list and a half-written question, and shows them to nobody else', async () => {
      const shared = await chrome.person();
      const ana = await begin(shared, questions);
      await write(ana, 'First?');
      await ana.type(ask, 'Half');
      await ana.close();
      const ben = await shared.open(questions);
      expect(await ben.text()).not.toMatch(/First|Half/);
      await ben.type('Your name', 'Ben');
      await ben.press('Start');
      expect([await list(ben), await ben.run(`document.querySelector('textarea').value`)]).toEqual([[], '']);
      await ben.press('Not Ben?');
      await ben.type('Your name', 'Ana');
      await ben.press('Go on as Ana');
      expect([await list(ben), await ben.run(`document.querySelector('textarea').value`)]).toEqual([['First?'], 'Half']);
    });
    it('saves everything when it is open twice', async () => {
      const ana = await chrome.person();
      const [left, right] = [await begin(ana, questions), await begin(ana, questions)];
      await write(left, 'First?');
      await write(right, 'Second?');
      await left.until(`document.body.innerText.includes('Second?')`);
      await left.press('Save my questions');
      expect(questionsFrom([(await ana.saved(1))[0]!.content]).map(({ question }) => question)).toEqual(['First?', 'Second?']);
    });
  });
});
