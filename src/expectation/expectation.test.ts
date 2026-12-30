import { describe, expect, it } from 'vitest';

import { InvalidCaseError, admitCases, conflictsOf, misfits, unusedTools, type Case, type WantedCall } from './index.js';

const ask = (id: string, expected: Case['expect'], question = 'q'): Case => ({ id, question, expect: expected });

it('names every way in which an answer does not fit', () => {
  const expected = { says: ['North', '41250'], neverSays: ['South'] };
  expect(misfits(expected, 'North is at 41250')).toEqual([]);
  expect(misfits(expected, 'South is at 41250')).toEqual(['it does not say "North"', 'it says "South"']);
});

it('a dress of size M is not one of size S because the answer says "It\'s", and $110.00 is 110', () => {
  const dress = { says: ['S', '110'] };
  expect(misfits(dress, "It's black, size M, $110.00.")).toEqual(['it does not say "S"']);
  expect(misfits(dress, "It's black, size S, $110.00.")).toEqual([]);
});

describe('several wordings of one thing', () => {
  const count = { says: [['2', 'two'], 'Vestmark'] };
  it.each(['Two depots are open in Vestmark.', 'Vestmark: 2'])('one of them is enough: %s', (answer) => expect(misfits(count, answer)).toEqual([]));
  it('but one of them has to be there, and so has everything else', () => {
    expect(misfits(count, 'Three depots are open in Vestmark.')).toEqual(['it does not say "2" or "two"']);
    expect(misfits(count, 'Two depots are open.')).toEqual(['it does not say "Vestmark"']);
  });
  it('is no contradiction as long as one of them is allowed', () => {
    const [either, notTwo, neither] = [ask('either', { says: [['2', 'two']] }), ask('not two', { neverSays: ['two'] }), ask('neither', { neverSays: ['two', '2'] })];
    expect(conflictsOf(either, [either, notTwo])).toEqual([]);
    expect(conflictsOf(either, [either, notTwo, neither])).toEqual(['neither']);
    expect(conflictsOf(neither, [either, neither])).toEqual(['either']);
    expect(() => admitCases([ask('a', { says: [['2', 'two']], neverSays: ['two'] })])).not.toThrow();
  });
  it('is a contradiction when several cases forbid them together', () => {
    const [half, rest] = [ask('half', { says: [['2', 'two']], neverSays: ['two'] }), ask('rest', { neverSays: ['2'] })];
    expect(conflictsOf(half, [half, rest])).toEqual(['rest']);
    expect(conflictsOf(rest, [half, rest])).toEqual(['half']);
    const innocent = ask('no word either', { neverSays: ['two'] });
    expect(conflictsOf(innocent, [half, rest, innocent])).toEqual([]);
    const twice = [ask('either', { says: [['2', 'two']] }), ask('no digit', { neverSays: ['2'] }), ask('nor here', { neverSays: ['2'] }), ask('no word', { neverSays: ['two'] })];
    expect(conflictsOf(twice[1]!, twice)).toEqual(['either', 'no word']);
    const three = [ask('either', { says: [['2', 'two']] }), ask('no digit', { neverSays: ['2'] }), ask('no word', { neverSays: ['two'] }), ask('place', { says: ['Vestmark'] })];
    expect(three.map((one) => conflictsOf(one, three))).toEqual([['no digit', 'no word'], ['either', 'no word'], ['either', 'no digit'], []]);
  });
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
  it('knows that North can be said without North Pole, but not the other way round', () => {
    const [north, pole] = [ask('north', { says: ['North'], neverSays: ['South'] }), ask('pole', { says: ['North Pole'] })];
    const [noPole, noNorth] = [ask('no pole', { neverSays: ['North Pole'] }), ask('no north', { neverSays: ['North'] })];
    expect(conflictsOf(north, [north, noPole])).toEqual([]);
    expect(conflictsOf(pole, [pole, noNorth])).toEqual(['no north']);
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
    ['no wording to choose from', [ask('a', { says: ['x', []] })]],
    ['an empty wording', [ask('a', { says: [['x', ' ']] })]],
    ['wordings inside wordings', [ask('a', { says: [['x', ['y']]] as never })]],
    ['wordings where every one is forbidden anyway', [ask('a', { neverSays: [['x', 'y']] as never })]],
    ['wordings for a tool', [ask('a', { says: ['x'], uses: [['t', 'u']] as never })]],
    ['a tool without its input', [ask('a', { says: ['x'], uses: [{ tool: 't' }] as never })]],
    ['a tool without a name', [ask('a', { says: ['x'], uses: [{ tool: ' ', input: { a: 1 } }] })]],
    ['an empty input, which would fit every call', [ask('a', { says: ['x'], uses: [{ tool: 't', input: {} }] })]],
    ['an input that is a list', [ask('a', { says: ['x'], uses: [{ tool: 't', input: ['a'] }] as never })]],
    ['a misspelled word beside the input', [ask('a', { says: ['x'], uses: [{ tool: 't', input: { a: 1 }, times: 2 }] as never })]],
    ['an input that no file could hold', [ask('a', { says: ['x'], uses: [{ tool: 't', input: { when: new Date(0) } }] })]],
    ['an input that is not a number', [ask('a', { says: ['x'], uses: [{ tool: 't', input: { a: [Number.NaN] } }] })]],
    ['an input that is missing inside', [ask('a', { says: ['x'], uses: [{ tool: 't', input: { a: { b: undefined } } }] })]],
    ['wordings that are all forbidden', [ask('a', { says: [['2', 'two']], neverSays: ['two', '2'] })]],
    ['no expectation at all', [{ id: 'a', question: 'q' } as never]],
    ['no cases', []],
    ['no list', 'x' as never],
    ['something that is no case', [null as never]],
    ['a misspelled expectation', [ask('a', { says: ['x'], neverSay: ['y'] } as never)]],
    ['an expectation in the wrong place', [{ ...ask('a', { says: ['x'] }), uses: ['t'] } as never]],
    ['an unknown answer beside a known one', [ask('a', { unknown: true, says: ['x'] })]],
    ['an unknown answer that is not true', [ask('a', { unknown: false } as never)]],
    ['a case nobody can get right', [ask('a', { says: ['41250'], neverSays: ['41,250'] })]],
  ])('%s', (_, cases) => expect(() => admitCases(cases)).toThrow(InvalidCaseError));

  it('and says what is wrong with an empty list of wordings', () => expect(() => admitCases([ask('a', { says: ['x', []] })])).toThrow('one is enough'));
  it.each([['of phrases', new Array(1)], ['of wordings', [['x', , 'y']]]])('a hole in a list %s', (_, says) => expect(() => admitCases([ask('a', { says: says as never })])).toThrow(InvalidCaseError));

  it('gives back a copy of all of it, so later changes to yours do no harm', () => {
    const yours = [ask('a', { says: ['x', ['2', 'two']], neverSays: ['y'], uses: ['look', { tool: 'read', input: { sites: ['East', null, true, 2] } }] }), ask('b', { neverSays: ['x'] })];
    const [before, own] = [structuredClone(yours), admitCases(yours)];
    (yours[0]!.expect.says![1] as string[]).push('three');
    ((yours[0]!.expect.uses![1] as WantedCall).input['sites'] as unknown[]).push('West');
    (yours[0]!.expect.uses as unknown[]).length = 1;
    (yours[0]!.expect.neverSays as string[]).push('z');
    yours.reverse();
    expect(own).toEqual(before);
  });
  it('lets a question through whose answer nobody knows', () => expect(admitCases([ask('a', { unknown: true })])).toEqual([ask('a', { unknown: true })]));
  it('lets a good list through', () => expect(() => admitCases([ask('a', { says: ['x'] }), ask('b', { neverSays: ['x'] })])).not.toThrow());
});
