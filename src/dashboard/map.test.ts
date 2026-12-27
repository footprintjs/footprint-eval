import { describe, expect, it } from 'vitest';

import type { Verdict } from '../strategy/index.js';
import type { PageData, PageRow } from './data.js';
import { cut, layoutOf, nextTile } from './layout.js';
import { mapOf } from './map.js';

/** One question. Every run is a list with one verdict per column. */
const row = (id: string, ...runs: readonly (readonly Verdict[])[]): PageRow => ({ id, question: `${id}?`, runs: runs.map((cells) => ({ answer: 'x', cells: cells.map((verdict) => ({ verdict, word: verdict, why: '' })) })) });
const none = { 'good': 0, 'bad': 0, 'cannot tell': 0 };
const page = (...versions: readonly (readonly PageRow[])[]): PageData => ({ title: '', columns: ['correctness', 'tone'], versions: versions.map((rows, i) => ({ name: `v${String(i)}`, about: '', runs: 10, counts: [{ ...none, bad: 5 }, { ...none, 'cannot tell': 10 }], rows, remarks: [] })) });

describe('the tiles', () => {
  const tileOf = (...verdicts: readonly Verdict[]) => mapOf(page([row('a', ...verdicts.map((one): Verdict[] => [one, 'good']))])).rows[0]!.tiles[0];
  it('show the worst that was said, and in how many of the runs', () => {
    expect(tileOf('good', 'bad', 'cannot tell', 'bad')).toEqual({ kind: 'bad', share: 0.5, mark: '2/4', words: '✕ bad, 2 of 4' });
    expect(tileOf('bad', 'bad')).toMatchObject({ kind: 'bad', share: 1, mark: '✕' });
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
  const content = { columns: 3, versions: 4, rows: 12, question: 60, name: 16 };
  it.each([[350, content], [700, content], [700, { ...content, versions: 1 }], [1200, { ...content, question: 10 }]])('fits into %s pixels', (room, what) => expect(layoutOf(room, what).width).toBe(room));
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
});

it('the arrow keys go to the next tile, over empty places, and never off the map', () => {
  const there = [[true, false, true], [true, true, true]];
  const from = (key: string, row: number, slot: number) => nextTile(key, row, slot, (r, s) => there[r]?.[s]);
  expect([from('ArrowRight', 0, 0), from('ArrowLeft', 0, 2), from('ArrowDown', 0, 2), from('ArrowUp', 1, 0)]).toEqual([[0, 2], [0, 0], [1, 2], [0, 0]]);
  expect([from('ArrowUp', 1, 1), from('ArrowUp', 0, 0), from('ArrowRight', 1, 2), from('Enter', 0, 0)]).toEqual([undefined, undefined, undefined, undefined]);
});
