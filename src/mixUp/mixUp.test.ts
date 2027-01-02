import { describe, expect, it } from 'vitest';

import type { SavedRun } from '../recording/index.js';
import { mixUpsBetween, mixUpsIn, otherSetUp } from './index.js';

/** A file that says with which model and which memory its agent was built. */
const run = (id: string, model: string, memory = 'm', more: object = {}): SavedRun => ({
  id, question: 'q', ownWords: true, whole: true, failed: false, stoppedEarly: false, toolsUsed: [],
  recording: { events: [{ type: 'agentfootprint.agent.run_configured', payload: { llm: { model }, memories: [{ retrieval: memory }], ...more } }] },
});
const files = (name: string, models: readonly string[], memory = 'm') => ({ runs: models.map((model, i) => run(`${name}${String(i)}`, model, memory)), refused: [] });
const rest = (...ids: readonly string[]) => [{ id: 'case', runs: ids.map((runId) => ({ runId })) }, { id: 'asked by nobody', runs: [{}] }];
const none = { before: [], after: [] };

describe('inside one version', () => {
  it('names the file that differs, its place, and the cases that rest on it', () =>
    expect(mixUpsIn(files('r', ['a', 'b', 'a']), rest('r1', 'r2'))).toEqual([{ at: [1], runs: ['r1'], of: 3, field: 'llm.model', here: '"b"', others: '"a"', also: [], cases: ['case'] }]));
  it('counts the places in the list that was handed in, also when a file before it could not be read', () =>
    expect(mixUpsIn({ ...files('r', ['a', 'b', 'a']), refused: [{ at: 0, why: 'not a saved recording' }] }, []).map(({ at }) => at)).toEqual([[2]]));
  it('names files that differ in the same way together, and others apart', () =>
    expect(mixUpsIn(files('r', ['a', 'a', 'a', 'a', 'a', 'b', 'c', 'b']), []).map(({ at, here }) => [at, here])).toEqual([[[5, 7], '"b"'], [[6], '"c"']]));
  it('names every further field', () =>
    expect(mixUpsIn({ runs: [run('1', 'a'), run('2', 'a'), run('3', 'b', 'n', { window: 'w' })], refused: [] }, [])).toEqual([expect.objectContaining({ field: 'llm.model', also: ['memories[0].retrieval', 'window'] })]));
  it('says nothing when all are alike, or when every file is another one', () => {
    expect(mixUpsIn(files('r', ['a', 'a']), [])).toEqual([]);
    expect(mixUpsIn(files('r', ['a', 'b', 'c']), [])).toEqual([]);
    expect(mixUpsIn(files('r', []), [])).toEqual([]);
  });
});

describe('between two versions', () => {
  it('knows a file of the other version, on both sides', () => {
    const found = mixUpsBetween(files('old', ['a', 'a', 'b']), files('new', ['b', 'a', 'b']), none);
    expect(found.before).toEqual([expect.objectContaining({ runs: ['old2'], isOtherVersion: true })]);
    expect(found.after).toEqual([expect.objectContaining({ runs: ['new1'], isOtherVersion: true })]);
    expect(found).not.toHaveProperty('sameSetUp');
  });
  it('but not one that only differs, or that agrees with the other version in a part of what sets them apart', () => {
    expect(mixUpsBetween(files('old', ['a', 'a']), files('new', ['b', 'c', 'b']), none).after).toEqual([expect.not.objectContaining({ isOtherVersion: true })]);
    const half = { runs: [...files('new', ['b', 'b'], 'n').runs, run('half', 'a', 'n')], refused: [] };
    expect(mixUpsBetween(files('old', ['a', 'a'], 'm'), half, none).after).toEqual([expect.not.objectContaining({ isOtherVersion: true })]);
  });
  it('says when both describe the same, and what it could not compare', () => {
    expect(mixUpsBetween(files('old', ['a', 'a']), files('new', ['a', 'a', 'a']), none)).toEqual({ before: [], after: [], sameSetUp: { varies: [] } });
    const daily = (name: string) => ({ runs: ['1', '2', '3'].map((at) => run(name + at, 'a', 'm', { at: name + at })), refused: [] });
    const steady = files('new', ['a', 'a', 'a']);
    for (const [was, is] of [[daily('old'), daily('new')], [daily('old'), steady], [steady, daily('new')]] as const) expect(mixUpsBetween(was, is, none).sameSetUp).toEqual({ varies: ['at'] });
  });
  it('does not say so without a file, or when nothing is known', () => {
    expect(mixUpsBetween(files('old', []), files('new', ['a']), none)).not.toHaveProperty('sameSetUp');
    const mute = { runs: [{ ...run('x', 'a'), recording: { events: [] } }], refused: [] };
    expect(mixUpsBetween(mute, mute, none)).not.toHaveProperty('sameSetUp');
  });
});

describe('one more run', () => {
  const before = files('r', ['a', 'a', 'b', 'a']).runs;
  it('is told from most of those before it', () => {
    expect(otherSetUp(before, run('x', 'a'))).toBeUndefined();
    expect(otherSetUp(before, run('x', 'c', 'n'))).toEqual({ field: 'llm.model', here: '"c"', others: '"a"', also: ['memories[0].retrieval'] });
  });
  it('is compared with a single one too, and with none there is nothing to say', () => {
    expect(otherSetUp(before.slice(0, 1), run('x', 'c'))).toMatchObject({ field: 'llm.model' });
    expect(otherSetUp([], run('x', 'c'))).toBeUndefined();
  });
});
