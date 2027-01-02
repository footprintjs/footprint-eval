import { describe, expect, it } from 'vitest';

import type { OwnNumber, OwnNumberChange } from '../ownNumbers/index.js';
import { ownNumberText, ownShiftLines } from './ownNumbers.js';

const number: OwnNumber = { name: 'n', unit: 'points', usual: 1.8, least: 0, most: 3, runs: 15, notKnown: 0 };
const change: OwnNumberChange = { name: 'n', unit: 'points', better: 'more', before: 1, after: 2, change: 'more', questions: { thisWay: 2, of: 3 }, mayBeChance: false };

describe('ownNumberText', () => {
  it.each<[string, OwnNumber]>([
    ['1.8 points on average, from 0 to 3, in 15 runs', number],
    ['1.8 points on average, from 0 to 3, in 15 runs, and not known in 2 runs', { ...number, notKnown: 2 }],
    ['99.97 points on average, from 99.96 to 100, in 15 runs', { ...number, usual: 99.97, least: 99.96, most: 100 }],
    ['Always 3 points, in 1 run', { ...number, usual: 3, least: 3, runs: 1 }],
    ['Its number is not known in 4 runs', { name: 'n', runs: 0, notKnown: 4 }],
    ['Its number is not known, because there is no run', { name: 'n', runs: 0, notKnown: 0 }],
  ])('%s', (text, one) => expect(ownNumberText(one)).toBe(text));
  it('without a unit', () => { const { unit: _, ...bare } = number; expect(ownNumberText(bare)).toBe('1.8 on average, from 0 to 3, in 15 runs'); });
});

describe('ownShiftLines', () => {
  const { better: _, ...silent } = change;
  it.each<[string, OwnNumberChange]>([
    ['n: clearly better, 1 points before and 2 points now', change],
    ['n: clearly worse, 1 points before and 2 points now', { ...change, better: 'less' }],
    ['n: clearly better, 2 points before and 1 points now', { ...change, better: 'less', change: 'less', before: 2, after: 1 }],
    ['n: clearly higher, 1 points before and 2 points now', silent],
    ['n: clearly lower, 2 points before and 1 points now', { ...silent, change: 'less', before: 2, after: 1 }],
    ['n: better, but that may be chance, 1 points before and 2 points now', { ...change, mayBeChance: true }],
    ['n: better in 2 of 3 questions, but that may be chance, 9 points before and 2 points now', { ...change, before: 9, mayBeChance: true }],
    ['n: clearly better in 2 of 3 questions, 9 points before and 2 points now', { ...change, before: 9 }],
    ['n: clearly better, 1 points before and 2 points now, without 1 question of which a version has no number', { ...change, leftOut: 1 }],
    ['n: clearly better, 1.0001 points before and 1.0002 points now', { ...change, before: 1.0001, after: 1.0002 }],
    ['n: the same number, 1 points before and 1 points now', { name: 'n', unit: 'points', change: 'same', before: 1, after: 1 }],
    ['n: the numbers cannot be compared, because no question has one in both versions', { name: 'n', change: 'not known' }],
  ])('%s', (text, one) => expect(ownShiftLines([one])).toEqual([text]));
  it('says nothing without numbers', () => expect(ownShiftLines()).toEqual([]));
});
