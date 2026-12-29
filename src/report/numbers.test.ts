import { describe, expect, it } from 'vitest';

import type { NumberChange, Numbers } from '../numbers/index.js';
import { amountOf, wordFor } from './index.js';
import { numberLines, shiftLines } from './numbers.js';

const numbers: Numbers = { seconds: { middle: 1.929, slowest: 3.199 }, modelCalls: 7 / 3, toolCalls: 4 / 3, tokens: 2151.9, dollars: { perRun: 0.00026678, together: 0.00320143, isAll: true }, notKnown: [], runs: [] };
const text = (more: Partial<Numbers> = {}, whose?: string): string => numberLines({ ...numbers, ...more }, whose).join('\n');
const change = (what: NumberChange['what'], before: number, after: number, mayBeChance = false): NumberChange => ({ what, before, after, change: after > before ? 'more' : 'less', mayBeChance });

describe('what one version took', () => {
  it('is said in two sentences', () => expect(text()).toBe('What it took: 1.93 s in the middle run of a question, and 3.2 s in the slowest run of all. On average 2.33 model calls, 1.33 tool calls, 2,150 tokens. 0.000267 dollars a run, 0.0032 dollars together'));
  it('names the version, and says nothing about dollars without a price', () => {
    const { dollars: _, ...rest } = numbers;
    expect(numberLines(rest, 'old')[0]).toMatch(/^What it took, old version: .* 2,150 tokens$/);
  });
  it('says one call, and two calls', () => expect(text({ modelCalls: 2, toolCalls: 1 })).toContain('On average 2 model calls, 1 tool call, '));
  it('says "not known" and why, and never 0', () => {
    expect(numberLines({ dollars: { together: 0.5, isAll: false }, notKnown: [{ what: 'a model call has no token counts', runs: 2 }], runs: [] })).toEqual([
      'What it took: time not known. On average model calls not known, tool calls not known, tokens not known. Cost of a run not known, at least 0.5 dollars together',
      '- In 2 runs a model call has no token counts',
    ]);
  });
  it('says "cost not known" when nothing of it is known, and never "at least 0"', () => expect(text({ dollars: { isAll: false } })).toMatch(/2,150 tokens\. Cost not known$/));
  it('says in how many questions, when one run that hung turned the averages round', () => {
    const turned = { ...change('seconds', 7.55, 5.1), change: 'more', questions: { thisWay: 11, of: 12 } } as const;
    expect(shiftLines([turned])).toEqual(['Clearly different in the new version: slower in 11 of 12 questions (7.55 s before, 5.1 s now)']);
    expect(wordFor(turned, [2, 5])).toBe('slower');
  });
  it('is silent when nobody asked for it', () => expect([numberLines(undefined), shiftLines(undefined)]).toEqual([[], []]));
});

describe('what changed', () => {
  it('puts what is clear first, and keeps what may be chance apart', () => {
    expect(shiftLines([change('seconds', 1.9, 3.8), change('modelCalls', 2, 2.5, true), change('toolCalls', 3, 1), { what: 'tokens', change: 'same', before: 5, after: 5 }, { what: 'dollars', change: 'not known' }])).toEqual([
      'Clearly different in the new version: slower (1.9 s before, 3.8 s now); fewer tool calls (3 before, 1 now)',
      'Different, but may be chance: model calls (2 before, 2.5 now)',
      'About the same: tokens',
      'Cannot be compared: cost',
    ]);
  });
  it('says once for each line how many questions it is silent about', () => {
    const without = (leftOut: number, one: NumberChange): NumberChange => ({ ...one, leftOut });
    expect(shiftLines([without(1, change('seconds', 1.9, 3.8)), change('modelCalls', 3, 1), without(1, change('toolCalls', 3, 1)), without(2, change('tokens', 2, 3, true)), without(2, { what: 'dollars', change: 'same', before: 5, after: 5 })])).toEqual([
      'Clearly different in the new version, without 1 question that a version never finished or was never asked: slower (1.9 s before, 3.8 s now); fewer tool calls (3 before, 1 now)',
      'Clearly different in the new version: fewer model calls (3 before, 1 now)',
      'Different, but may be chance, without 2 questions that a version never finished or was never asked: tokens (2 before, 3 now)',
      'About the same, without 2 questions that a version never finished or was never asked: cost',
    ]);
  });
  it('says in how many questions beside numbers that hold every question', () => {
    const nine = { ...change('dollars', 3, 1), leftOut: 1, questions: { thisWay: 9, of: 10 } };
    expect([wordFor(nine), wordFor(nine, [3, 2]), wordFor(nine, [undefined, 2])]).toEqual(['cheaper', 'cheaper in 9 of 10 questions', 'cheaper in 9 of 10 questions']);
    expect(wordFor({ ...change('dollars', 3, 1), questions: { thisWay: 10, of: 10 } }, [3, 2])).toBe('cheaper');
  });
  it('calls two numbers that read the same about the same, unless the difference is clear', () => {
    expect(shiftLines([change('tokens', 2069, 2071, true)])).toEqual(['About the same: tokens']);
    // Then with as many digits as it takes to see it.
    expect(shiftLines([change('tokens', 12310, 12335)])).toEqual(['Clearly different in the new version: more tokens (12,310 before, 12,340 now)']);
  });
  it('has a word for each direction, and none where luck could be the reason', () => {
    const words = (['seconds', 'modelCalls', 'toolCalls', 'tokens', 'dollars'] as const).flatMap((what) => [wordFor(change(what, 1, 2)), wordFor(change(what, 2, 1))]);
    expect(words).toEqual(['slower', 'faster', 'more model calls', 'fewer model calls', 'more tool calls', 'fewer tool calls', 'more tokens', 'fewer tokens', 'more expensive', 'cheaper']);
    expect(wordFor(change('seconds', 1, 2, true))).toBeUndefined();
  });
});

it.each([[0.0000001234, '0.000000123 dollars'], [0.0119356, '0.0119 dollars'], [1234.5, '1,230 dollars'], [0, '0 dollars']])('writes %d so that a person can read it', (value, written) => expect(amountOf('dollars', value)).toBe(written));
