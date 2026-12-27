import { describe, expect, it } from 'vitest';

import type { Verdict } from '../strategy/index.js';
import type { PageData, PageRow } from './data.js';
import { cut, lettersOf } from './cut.js';
import { layoutOf, nextTile } from './layout.js';
import { mapOf } from './map.js';

/** One question. Every run is a list with one verdict per column. */
const row = (id: string, ...runs: readonly (readonly Verdict[])[]): PageRow => ({ id, question: `${id}?`, runs: runs.map((cells) => ({ answer: 'x', cells: cells.map((verdict) => ({ verdict, word: verdict, why: '' })) })) });
const none = { 'good': 0, 'bad': 0, 'cannot tell': 0 };
const page = (...versions: readonly (readonly PageRow[])[]): PageData => ({ title: '', columns: ['correctness', 'tone'], versions: versions.map((rows, i) => ({ name: `v${String(i)}`, about: '', runs: 7, counts: [{ ...none, good: 5, bad: 5 }, { ...none, 'cannot tell': 10 }], rows, remarks: [] })) });

describe('the tiles', () => {
  const tileOf = (...verdicts: readonly Verdict[]) => mapOf(page([row('a', ...verdicts.map((one): Verdict[] => [one, 'good']))])).rows[0]!.tiles[0];
  it('show the worst that was said, and in how many of the runs', () => {
    expect(tileOf('good', 'bad', 'cannot tell', 'bad')).toEqual({ kind: 'bad', share: 2 / 3, open: 0.25, mark: '2/3', words: '✕ bad, 2 of 3 and 1 cannot tell' });
    expect(tileOf('bad', 'bad')).toMatchObject({ kind: 'bad', share: 1, mark: '✕' });
  });
  it('never make runs that cannot be told look fine beside a bad one', () => expect(tileOf('bad', 'cannot tell', 'cannot tell', 'cannot tell', 'cannot tell')).toEqual({ kind: 'bad', share: 1, open: 0.8, mark: '✕', words: '✕ bad, 1 of 1 and 4 cannot tell' }));
  it('stay readable with many runs', () => {
    const many = (bad: number, all: number) => tileOf(...Array.from({ length: all }, (_, i): Verdict => (i < bad ? 'bad' : 'good')))!.mark;
    expect([many(8, 9), many(2, 12), many(1, 300), many(299, 300)]).toEqual(['8/9', '17%', '1%', '99%']);
  });
  it('never look fine when something cannot be told', () => expect(tileOf('good', 'good', 'cannot tell')).toMatchObject({ kind: 'cannot tell', mark: '?' }));
  it('carry no praise when nothing is objected to', () => expect(tileOf('good')).toMatchObject({ kind: 'fine', mark: '' }));
});

describe('the map', () => {
  it('has a place for every version in every column, with its totals', () => {
    expect(mapOf(page([], [])).slots).toEqual([
      { column: 0, version: 0, bad: 50, cannotTell: 0 }, { column: 0, version: 1, bad: 50, cannotTell: 0 },
      { column: 1, version: 0, bad: 0, cannotTell: 100 }, { column: 1, version: 1, bad: 0, cannotTell: 100 },
    ]);
  });
  it('gives a version without runs no good marks', () => {
    const { versions: [first], ...rest } = page([row('a', ['good', 'good'])]);
    expect(mapOf({ ...rest, versions: [{ ...first!, runs: 0, counts: [none, none] }] }).slots).toEqual([{ column: 0, version: 0, bad: 0, cannotTell: 100 }, { column: 1, version: 0, bad: 0, cannotTell: 100 }]);
  });
  it('puts wrong answers first, and other objections after any wrong answer', () => {
    const calm = row('calm', ['good', 'good']);
    const rude = row('rude', ['good', 'bad']);
    const once = row('once', ['bad', 'good'], ['good', 'good'], ['good', 'good']);
    const always = row('always', ['bad', 'good']);
    expect(mapOf(page([calm, rude, once, always], [calm, rude, once, always])).rows.map(({ id }) => id)).toEqual(['always', 'once', 'rude', 'calm']);
  });
  it('leaves a place empty when a version was not asked', () => {
    const { rows } = mapOf(page([row('a', ['good', 'bad'])], [row('b', ['bad', 'good'])]));
    expect(rows.map(({ id, tiles }) => [id, tiles.map((tile) => tile?.kind)])).toEqual([['b', [undefined, 'bad', undefined, 'fine']], ['a', ['fine', undefined, 'bad', undefined]]]);
  });
});

describe('the layout', () => {
  const content = { columns: 3, versions: 4, rows: 12, question: 60, name: 16, percents: false };
  it.each([[350, content], [700, content], [700, { ...content, versions: 1 }], [1200, { ...content, question: 10 }]])('fits into %s pixels', (room, what) => expect(layoutOf(room, what).width).toBe(room));
  it('has room for a percent on every tile that may need one', () => expect(layoutOf(350, { ...content, columns: 9, percents: true }).slot - 3).toBeGreaterThanOrEqual(26));
  it('gets wider than the screen before a tile is too small to press', () => {
    const { slot, width, x } = layoutOf(350, { ...content, columns: 9 });
    expect(slot).toBe(24);
    expect(width).toBe(x(35) + 24);
  });
  it('sets the columns apart, and stands questions above the tiles only on a narrow screen', () => {
    const { x, slot, stacked } = layoutOf(700, content);
    expect(x(1) - x(0)).toBeCloseTo(slot);
    expect(x(4) - x(3)).toBeCloseTo(slot + 16);
    expect([stacked, layoutOf(350, content).stacked]).toEqual([false, true]);
  });
  it('shortens in the middle, where questions of one kind are alike', () => {
    expect(cut('How many parcels did the depot Tarnby handle?', 28)).toBe('How many parc…Tarnby handle?');
    expect([cut('short', 5), cut('longer', 1), cut('longer', 0)]).toEqual(['short', 'l…', 'l…']);
  });
  it('gives wide signs the room they take, and cuts none in half', () => {
    const [chinese, family] = ['塔恩比仓库上周处理了多少个包裹', '👩‍👩‍👧'];
    expect([lettersOf(chinese), lettersOf(family), lettersOf('abc')]).toEqual([30, 2, 3]);
    expect(lettersOf(cut(chinese, 15))).toBeLessThanOrEqual(15);
    expect(cut(family.repeat(9), 9)).toBe(`${family.repeat(2)}…${family.repeat(2)}`);
  });
});

it('the arrow keys go to the next tile, over empty places, and never off the map', () => {
  const there = [[true, false, true], [true, true, true]];
  const from = (key: string, row: number, slot: number) => nextTile(key, row, slot, (r, s) => there[r]?.[s]);
  expect([from('ArrowRight', 0, 0), from('ArrowLeft', 0, 2), from('ArrowDown', 0, 2), from('ArrowUp', 1, 0)]).toEqual([[0, 2], [0, 0], [1, 2], [0, 0]]);
  expect([from('ArrowUp', 1, 1), from('ArrowUp', 0, 0), from('ArrowRight', 1, 2), from('Enter', 0, 0)]).toEqual([undefined, undefined, undefined, undefined]);
});
