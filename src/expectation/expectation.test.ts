import { describe, expect, it } from 'vitest';

import { InvalidCaseError, admitCases, conflictsOf, misfits, unusedTools, type Case } from './index.js';

const ask = (id: string, expected: Case['expect'], question = 'q'): Case => ({ id, question, expect: expected });

it('names every way in which an answer does not fit', () => {
  const expected = { says: ['North', '41250'], neverSays: ['South'] };
  expect(misfits(expected, 'North is at 41250')).toEqual([]);
  expect(misfits(expected, 'South is at 41250')).toEqual(['it does not say "North"', 'it says "South"']);
});

it('names the tools that did not work', () => {
  expect(unusedTools({ uses: ['a', 'b'] }, ['b'])).toEqual(['a']);
  expect(unusedTools({ says: ['x'] }, [])).toEqual([]);
});

describe('cases that contradict each other', () => {
  const yes = ask('yes', { says: ['41250'] });
  it('finds them from both sides', () => {
    const no = ask('no', { neverSays: ['41,250'] });
    expect(conflictsOf(yes, [yes, no])).toEqual(['no']);
    expect(conflictsOf(no, [yes, no])).toEqual(['yes']);
  });
  it('leaves other questions and cases that fit together alone', () => {
    expect(conflictsOf(yes, [yes, ask('other', { neverSays: ['41250'] }, 'another question'), ask('more', { says: ['North'] })])).toEqual([]);
  });
});

describe('a list of cases that could not judge anything is refused', () => {
  it.each([
    ['no id', [ask('', { says: ['x'] })]],
    ['the same id twice', [ask('a', { says: ['x'] }), ask('a', { says: ['y'] })]],
    ['no question', [ask('a', { says: ['x'] }, ' ')]],
    ['nothing expected', [ask('a', {})]],
    ['only a tool expected', [ask('a', { uses: ['t'] })]],
    ['empty lists', [ask('a', { says: [], neverSays: [] })]],
    ['an empty phrase', [ask('a', { says: [''] })]],
    ['a word instead of a list', [ask('a', { says: 'x' as never })]],
    ['no expectation at all', [{ id: 'a', question: 'q' } as never]],
    ['no cases', []],
    ['no list', 'x' as never],
    ['something that is no case', [null as never]],
    ['a misspelled expectation', [ask('a', { says: ['x'], neverSay: ['y'] } as never)]],
    ['an expectation in the wrong place', [{ ...ask('a', { says: ['x'] }), uses: ['t'] } as never]],
    ['a case nobody can get right', [ask('a', { says: ['41250'], neverSays: ['41,250'] })]],
  ])('%s', (_, cases) => expect(() => admitCases(cases)).toThrow(InvalidCaseError));

  it('lets a good list through', () => expect(() => admitCases([ask('a', { says: ['x'] }), ask('b', { neverSays: ['x'] })])).not.toThrow());
});
