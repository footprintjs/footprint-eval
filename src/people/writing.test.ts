/** What happens in the browser between two presses, without a browser. */
import { describe, expect, it } from 'vitest';

import { fileOf, itemsOf, nameFor, openIn, passOver, press, type Clicks } from './clicks.js';
import { askedIn, draftOf, isBlank, noDraft } from './draft.js';
import { isJudged, readReturned } from './returned.js';

const column = (name: string) => ({ name, asks: '?', good: 'g', bad: 'b', words: `words of ${name}` });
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
  });
  it('make a file that is understood when it comes back, and that holds no question and no answer', () => {
    const file: unknown = JSON.parse(JSON.stringify(fileOf({ holds: 'verdicts', page: 'p', by: { id: '1', name: 'Ana' }, items: itemsOf(press({}, 'a-two', tone, 'good'), shown) }, new Date(0))));
    expect(readReturned([file], 'verdicts', isJudged)).toEqual([file]);
    expect(JSON.stringify(file)).not.toMatch(/two[?!]/);
  });
  it.each([['Ana', 'verdicts-ana.json'], [' Zoë de Vries ', 'verdicts-zoë-de-vries.json'], ['../../x', 'verdicts-x.json'], ['李雷', 'verdicts-李雷.json'], ['…', 'verdicts-person.json']])('the file of %s is called %s', (name, file) => expect(nameFor('verdicts', name)).toBe(file));
});

describe('the form for a question', () => {
  const full = { question: ' How many? ', rightAnswer: ' Two. ', says: ' 2 \n\nVestmark\n2' };
  it('takes one word per line, each once', () => expect(askedIn(full, [])).toEqual({ question: 'How many?', rightAnswer: 'Two.', says: ['2', 'Vestmark'] }));
  it('says what is missing', () => {
    expect(askedIn({ ...full, question: ' ' }, [])).toBe('Please write the question.');
    expect(askedIn({ ...full, rightAnswer: '' }, [])).toBe('Please write what the right answer is.');
    expect(askedIn(full, [{ question: 'How many?', rightAnswer: 'x', says: [] }])).toBe('You have this question already.');
  });
  it('gives a question back as it was', () => {
    const asked = { question: 'How many?', rightAnswer: 'Two.', says: ['2', 'Vestmark'] };
    expect(askedIn(draftOf(asked), [])).toEqual(asked);
    expect([isBlank(noDraft), isBlank({ ...noDraft, says: ' \n' }), isBlank({ ...noDraft, says: 'x' })]).toEqual([true, true, false]);
  });
});
