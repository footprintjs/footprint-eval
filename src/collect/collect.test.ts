import { expect, it } from 'vitest';

import { cases, runsOf } from '../../examples/siteAgent.js';
import { admitCases } from '../expectation/index.js';
import { casesFrom } from './index.js';
import { nameFor } from './nameFor.js';

const runs = await runsOf('good');
const changed = (run: unknown, from: string, to: string): unknown => JSON.parse(JSON.stringify(run).replaceAll(from, to));

it('takes every question once, letter for letter, and never says what is right', () => {
  const found = casesFrom([...runs, ...runs]);
  expect(found.map(({ question }) => question)).toEqual(cases.map(({ question }) => question));
  expect(found[0]).toEqual({ id: 'how-hot-is-north', question: 'How hot is North?', expect: { unknown: true } });
  // The answer of the agent is in the file, and must not be in the case.
  expect(JSON.stringify(found)).not.toContain('41250');
  expect(() => admitCases(found)).not.toThrow();
});
it('leaves out what you have already, and takes no name twice', () => {
  const known = [{ ...cases[0]!, id: 'how-hot-is-south' }];
  const found = casesFrom(runs, known);
  expect(found.map(({ id }) => id)).toEqual(['how-hot-is-south-2', 'how-hot-is-east', 'how-hot-is-west', 'how-hot-is-moon']);
  expect(() => admitCases([...known, ...found])).not.toThrow();
});
it('takes a question that you have letter for letter, also where only a space differs', () => {
  const known = [{ ...cases[0]!, question: `${cases[0]!.question} ` }];
  expect(casesFrom(runs, known).map(({ question }) => question)).toEqual(cases.map(({ question }) => question));
});
it('gives two new questions with the same first words two names', () => {
  const long = 'How hot was it on every single day of the week in';
  const found = casesFrom([changed(runs[0], 'How hot is North?', `${long} North?`), changed(runs[1], 'How hot is South?', `${long} South?`)]);
  expect(found.map(({ id }) => id)).toEqual(['how-hot-was-it-on-every-single-day-of', 'how-hot-was-it-on-every-single-day-of-2']);
});
it('makes no case out of a question that was hidden, or of a file it cannot read', () => {
  expect(casesFrom([changed(runs[0], 'How hot is North?', '[REDACTED]'), changed(runs[1], 'How hot is South?', 'How hot is [REDACTED]?'), { no: 'recording' }])).toEqual([]);
});
it('says so when not one file can be read, instead of finding nothing in silence', () => {
  expect(() => casesFrom([{ run: runs[0] }, { no: 'recording' }])).toThrow('none of these files can be read. The first one: ');
  expect(casesFrom([])).toEqual([]);
});
it('makes no case out of a question without words', () => expect(casesFrom([changed(runs[0], 'How hot is North?', ' ')])).toEqual([]));

it.each([
  ['How hot is East?', 'how-hot-is-east'],
  ['¿Cuántos años?', 'cuántos-años'],
  ['暑いですか', '暑いですか'],
  // These vowel signs belong to the letter before them.
  ['कितना गर्म है?', 'कितना-गर्म-है'],
  ['?!', 'question'],
  ['Please tell me how hot it was in the East on Monday', 'please-tell-me-how-hot-it-was-in-the'],
  ['x'.repeat(100), 'x'.repeat(40)],
  // This letter is stored in two parts, and must not be cut in half.
  [`x${'𠀀'.repeat(60)}`, `x${'𠀀'.repeat(39)}`],
])('names %s', (question, name) => expect(nameFor(question, new Set())).toBe(name));
it('counts up until a name is free', () => expect(nameFor('a b', new Set(['a-b', 'a-b-2']))).toBe('a-b-3'));
