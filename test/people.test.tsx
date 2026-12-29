/** The two pages for people, as they are written. What happens in them is in `peoplePages.test.ts`. `npm run build` first. */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { runsOf } from '../examples/siteAgent.js';
import { instructionsOf } from '../src/aiJudge/words.js';
import { OneAnswer } from '../src/people/app/OneAnswer.js';
import { QuestionPage } from '../src/people/app/QuestionPage.js';
import { Rules } from '../src/people/app/Rules.js';
import type { ShelfFor } from '../src/people/app/shelf.js';
import { askForQuestions, askPeople, helpful, tone } from '../src/people/index.js';
import type { JudgeData } from '../src/people/judgePage.js';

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

it('a column that does not say what "cannot tell" means gets the words that an AI judge gets', () => {
  const { cannotTell: _, ...short } = helpful;
  const [column] = dataIn<JudgeData>(askPeople({ runs, ask: [short] })).columns;
  expect(instructionsOf(short)).toContain(`cannot tell: ${column!.cannotTell}\n`);
  expect(renderToStaticMarkup(createElement(Rules, { columns: [column!] }))).toContain(column!.cannotTell);
});
it('an answer stands with what was said before it, every question over its own answer, and "none" is not "not known"', () => {
  const marks = { answer: 'a', question: 'q' };
  const shown = (before?: JudgeData['cards'][number]['before']) => renderToStaticMarkup(createElement(OneAnswer, { card: { question: 'And West?', answer: 'It is 72.', marks, ...(before && { before }) }, columns: [], said: {}, press: () => undefined, passOver: () => undefined })).replace(/<[^>]*>/g, '|').replace(/\|+/g, '|');
  expect(shown([{ question: 'How hot is East?', answer: 'It is 38.' }, { question: 'Why?', answer: ' ' }, { question: 'And North?' }])).toContain('|Before this, in the same conversation|Question: How hot is East?|Answer: It is 38.|Question: Why?|Answer: none|Question: And North?|Answer: not known|Question|And West?|Answer|It is 72.|');
  expect(shown()).toMatch(/^\|Question\|And West\?\|Answer\|It is 72\.\|/);
});
it('both pages begin with the name, and show nothing of what somebody wrote before', () => {
  const kept = { browser: { id: 'b', name: 'Ana' }, 'q/b/ana': [{ question: 'Who runs it?', rightAnswer: 'Berg does.', says: [] }] };
  const shelfFor: ShelfFor = <Kept,>(name: string, empty: Kept) => ({ read: () => ((kept as Record<string, unknown>)[name] as Kept | undefined) ?? empty, change: () => undefined, watch: () => () => undefined, lasts: () => true });
  const html = renderToStaticMarkup(createElement(QuestionPage, { data: { page: 'q', title: 'Your questions' }, shelfFor }));
  expect(html).toMatch(/Your questions.*Your name.*value="Ana".*<button class="main">Go on as Ana/s);
  expect(html).not.toMatch(/Who runs it|Berg/);
});
