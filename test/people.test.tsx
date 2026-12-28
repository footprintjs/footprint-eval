/** The two pages for people, as they are written and as they are drawn. `npm run build` first. */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { runsOf } from '../examples/siteAgent.js';
import { JudgePage } from '../src/people/app/JudgePage.js';
import { QuestionPage } from '../src/people/app/QuestionPage.js';
import type { Shelf } from '../src/people/app/shelf.js';
import { passOver, press, type Clicks } from '../src/people/clicks.js';
import type { Asked } from '../src/people/file.js';
import { askForQuestions, askPeople, helpful, tone } from '../src/people/index.js';
import type { JudgeData } from '../src/people/judgePage.js';
import type { QuestionData } from '../src/people/questionPage.js';

const evil = '</script><script>alert(1)</script><img src=x onerror=alert(1)>';
const runs = await runsOf('admits');
const pages = { judge: askPeople({ title: evil, runs, ask: [helpful, { ...tone, good: evil }] }), questions: askForQuestions({ title: evil }) };
const dataIn = <Data,>(text: string): Data => JSON.parse(text.split('<script type="application/json" id="data">')[1]!.split('</script>')[0]!) as Data;

describe.each(Object.entries(pages))('the page for %s, as it is written', (name, page) => {
  const program = readFileSync(`dist/people/${name}.js`, 'utf8');
  it('holds everything it needs, may load or send nothing, and runs one program and no other', () => {
    expect(page).toContain(`content="default-src 'none'; script-src 'sha256-${createHash('sha256').update(program).digest('base64')}'; style-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'"`);
    expect(page.replace(program, '')).not.toMatch(/<(link|iframe|img|script[^>]* src)/);
    expect(program).not.toMatch(/\r|<\/script|<!--/);
    expect(program).not.toMatch(/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket/);
  });
  it('lets nothing out of a title, an answer or a rule become part of it', () => {
    const rest = page.replace(program, '');
    expect([rest.match(/<script/g)!.length, rest.match(/<\/script/g)!.length]).toEqual([2, 2]);
    expect(dataIn<{ title: string }>(page).title).toBe(evil);
  });
  it('passes on the licenses of what is built into it, and only those', () => {
    expect([...program.slice(0, program.indexOf('*/')).matchAll(/^(\S+)\n\nMIT License/gm)].map(([, one]) => one)).toEqual(['react', 'react-dom', 'scheduler']);
  });
  it('says what to do where its buttons cannot work, as in the preview of a mail', () => expect(page).toContain('<div id="app">Please save this file and open it in a browser'));
});

it('the page for verdicts holds questions, answers and rules, and nothing else of a run', () => {
  const { cards, columns, ...rest } = dataIn<JudgeData>(pages.judge);
  expect(Object.keys(rest).sort()).toEqual(['page', 'title']);
  expect(cards).toHaveLength(5);
  for (const card of cards) expect(Object.keys(card).sort()).toEqual(['answer', 'marks', 'question']);
  for (const column of columns) expect(Object.keys(column).sort()).toEqual(['asks', 'bad', 'cannotTell', 'good', 'name', 'words']);
  // This agent admits what it did not check, and AgentFootprint notes that below the answer. A person should not be told.
  expect(JSON.stringify(cards)).not.toMatch(/page limit|site page|not checked/i);
});

describe('the pages, as they are drawn', () => {
  const shelf = <Kept,>(kept: Kept, lasts = true): Shelf<Kept> => ({ read: () => kept, change: (how) => how(kept), lasts });
  const [ana, nobody] = [shelf({ id: '1', name: 'Ana' }), shelf({ id: '1', name: '' })];
  const drawn = (page: ReactElement): string => renderToStaticMarkup(page);
  const data = dataIn<JudgeData>(askPeople({ runs, ask: [helpful, tone] }));
  const [first, second] = data.cards as [JudgeData['cards'][number], JudgeData['cards'][number]];
  const judge = (clicks: Clicks, me = ana, lasts = true): string => drawn(createElement(JudgePage, { data, clicks: shelf(clicks, lasts), me }));
  const allOf = (cards: JudgeData['cards']): Clicks => cards.reduce((now, { marks }) => passOver(now, marks.answer, data.columns), {} as Clicks);

  it('start with the rules, and nobody starts without a name', () => {
    expect(judge({}, nobody)).toMatch(/How good are these answers\?.*0 of 5 done.*It dodges, answers another question.*Your name.*<button class="main" disabled="">Start/s);
    expect(judge({})).toContain('<button class="main">Start');
    expect(judge({})).not.toContain('Save my verdicts');
  });
  it('go on where the person stopped, and show what was pressed', () => {
    const html = judge({ ...allOf([first]), ...press({}, second.marks.answer, data.columns[0]!.words, 'bad') });
    expect(html).toContain('Answer 2 of 5');
    expect(html).toContain('1 of 5 done');
    expect(html).toContain(second.answer);
    expect([...html.matchAll(/aria-pressed="true">([^<]+)/g)].map(([, word]) => word)).toEqual(['bad']);
    expect(html).toContain('<button class="main">Save my verdicts');
  });
  it('show that somebody passed an answer over', () => expect(judge({ ...allOf(data.cards.slice(1)), [first.marks.answer]: { [data.columns[0]!.words]: 'not my subject' } })).toContain('aria-pressed="true">Not my subject'));
  it('end with thanks and the button to save', () => expect(judge(allOf(data.cards))).toMatch(/The end.*5 of 5 done.*All done, thank you.*<button class="main">Save my verdicts/s));
  it('say so when the browser keeps nothing', () => {
    expect(judge(allOf(data.cards))).toContain('You can stop and go on later in this browser.');
    expect(judge(allOf(data.cards), ana, false)).toContain('This browser forgets everything when you close the page.');
  });

  const questions = (asked: readonly Asked[], me = ana): string => drawn(createElement(QuestionPage, { data: dataIn<QuestionData>(askForQuestions()), asked: shelf(asked), me }));
  it('ask for questions, and list those that are there', () => {
    expect(questions([], nobody)).toMatch(/0 on your list.*Your name.*A question from your work.*What is the right answer\?.*<button class="main" disabled="">Save my questions.*Please type your name first\./s);
    expect(questions([])).toContain('There is nothing to save yet.');
    expect(questions([{ question: 'Who runs it?', rightAnswer: 'Berg does.', says: ['Berg', 'Vestmark'] }])).toMatch(/1 on your list.*Who runs it\?.*Berg does\..*Must be in it: Berg, Vestmark.*<button class="main">Save my questions/s);
  });
});
