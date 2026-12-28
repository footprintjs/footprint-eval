/** What happens in the browser between two presses, without a browser. */
import { describe, expect, it } from 'vitest';

import { fileOf, itemsOf, nameFor, openIn, passOver, press, type Clicks } from './clicks.js';
import { askedIn, draftOf, isBlank, noDraft, putIn, typed, without } from './draft.js';
import type { Asked } from './file.js';
import { areJudged, readReturned } from './returned.js';

const column = (name: string) => ({ name, asks: '?', good: 'g', bad: 'b', cannotTell: 'c', words: `words of ${name}` });
const card = (name: string) => ({ question: `${name}?`, answer: `${name}!`, marks: { question: `q-${name}`, answer: `a-${name}` } });
const shown = { cards: [card('one'), card('two')], columns: [column('helpful'), column('tone')] };
const [helpful, tone] = shown.columns.map(({ words }) => words) as [string, string];

describe('the buttons', () => {
  it('keep the last press, and an answer is done when everything about it was pressed', () => {
    let now: Clicks = {};
    expect(openIn(now, shown)).toEqual([0, 1]);
    now = press(press(now, 'a-one', helpful, 'good'), 'a-one', helpful, 'bad');
    expect(openIn(now, shown)).toEqual([0, 1]);
    now = press(now, 'a-one', tone, 'cannot tell');
    expect(openIn(now, shown)).toEqual([1]);
    expect(itemsOf(now, shown)).toEqual([
      { question: 'q-one', answer: 'a-one', column: 'helpful', words: helpful, said: 'bad' },
      { question: 'q-one', answer: 'a-one', column: 'tone', words: tone, said: 'cannot tell' },
    ]);
  });
  it('“Not my subject” goes for what is still open, and can be taken back', () => {
    const passed = passOver(press({}, 'a-one', tone, 'good'), 'a-one', shown.columns);
    expect(passed['a-one']).toEqual({ [helpful]: 'not my subject', [tone]: 'good' });
    expect(openIn(passed, shown)).toEqual([1]);
    expect(press(passed, 'a-one', helpful, 'good')['a-one']).toEqual({ [helpful]: 'good', [tone]: 'good' });
    expect(passOver(passed, 'a-one', shown.columns)['a-one']).toEqual({ [tone]: 'good' });
  });
  it('“Not my subject” takes the place of the verdicts when nothing is open any more', () => {
    const judged = press(press({}, 'a-one', tone, 'good'), 'a-one', helpful, 'bad');
    const passed = passOver(judged, 'a-one', shown.columns);
    expect(passed['a-one']).toEqual({ [helpful]: 'not my subject', [tone]: 'not my subject' });
    expect(openIn(passOver(passed, 'a-one', shown.columns), shown)).toEqual([0, 1]);
  });
  it('take a press back, and leave the others as they are', () => {
    const now = press(press(press({}, 'a-one', tone, 'good'), 'a-one', helpful, 'bad'), 'a-two', tone, 'bad');
    expect(press(now, 'a-one', helpful, undefined)).toEqual({ 'a-one': { [tone]: 'good' }, 'a-two': { [tone]: 'bad' } });
    expect(itemsOf(press(press({}, 'a-one', tone, 'good'), 'a-one', tone, undefined), shown)).toEqual([]);
  });
  it('make a file that is understood when it comes back, and that holds no question and no answer', () => {
    const file: unknown = JSON.parse(JSON.stringify(fileOf({ holds: 'verdicts', page: 'p', by: { id: '1', name: 'Ana' }, items: itemsOf(press({}, 'a-two', tone, 'good'), shown) }, new Date(0))));
    expect(readReturned([file], 'verdicts', areJudged)).toEqual([file]);
    expect(JSON.stringify(file)).not.toMatch(/two[?!]/);
  });
  const time = new Date(2026, 0, 2, 3, 4, 5);
  it.each([['Ana', 'ana'], [' Zoë de Vries ', 'zoë-de-vries'], ['../../x', 'x'], ['李雷', '李雷'], ['…', 'person']])('the file of %s is called after %s and the time', (name, file) => expect(nameFor('verdicts', name, time)).toBe(`verdicts-${file}-2026-01-02-03-04-05.json`));
});

describe('the form for a question', () => {
  const full = { ...noDraft, question: ' How many? ', rightAnswer: ' Two. ', says: ' 2 \n\nVestmark\n2' };
  it('takes one word per line, each once', () => expect(askedIn(full, [])).toEqual({ question: 'How many?', rightAnswer: 'Two.', says: ['2', 'Vestmark'] }));
  it('says what is missing', () => {
    expect(askedIn({ ...full, question: ' ' }, [])).toBe('Please write the question.');
    expect(askedIn({ ...full, rightAnswer: '' }, [])).toBe('Please write what the right answer is.');
    expect(askedIn(full, [{ question: 'How many?', rightAnswer: 'x', says: [] }])).toBe('You have this question already.');
  });
  it('gives a question back as it was', () => {
    const asked = { question: 'How many?', rightAnswer: 'Two.', says: ['2', 'Vestmark'] };
    expect(askedIn(draftOf(asked), [asked])).toEqual(asked);
    expect([isBlank(noDraft), isBlank({ ...noDraft, says: ' \n' }), isBlank({ ...noDraft, says: 'x' })]).toEqual([true, true, false]);
  });
  it('puts a changed question in place of the old one, and a new one beside the others', () => {
    const [one, two, three] = ['one', 'two', 'three'].map((question): Asked => ({ question, rightAnswer: 'x', says: [] })) as [Asked, Asked, Asked];
    const changing = typed(draftOf(one), 'question', 'three');
    expect(putIn([one, two], three, changing.insteadOf)).toEqual([two, three]);
    // Somebody presses "Change", empties the form, and writes a new question.
    const emptied = typed(typed(draftOf(one), 'question', ''), 'rightAnswer', ' ');
    expect(putIn([one, two], three, typed(emptied, 'question', 'three').insteadOf)).toEqual([one, two, three]);
    expect(askedIn(typed(draftOf(one), 'question', 'two'), [one, two])).toBe('You have this question already.');
    expect(without([one, two], 'one')).toEqual([two]);
  });
});
