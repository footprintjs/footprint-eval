import { describe, expect, it } from 'vitest';

import type { SavedRun } from '../recording/index.js';
import { mixUpsBetween, mixUpsIn, otherSetUp } from './index.js';

/** A file that says with which model and which memory its agent was built. */
const run = (id: string, model: string, memory = 'm', more: object = {}, question = 'q'): SavedRun => ({
  id, question, ownWords: true, whole: true, failed: false, stoppedEarly: false, toolsUsed: [],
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
    expect(found.before).toEqual([expect.objectContaining({ runs: ['old2'], otherVersion: 'these' })]);
    expect(found.after).toEqual([expect.objectContaining({ runs: ['new1'], otherVersion: 'these' })]);
    expect(found).not.toHaveProperty('sameSetUp');
  });
  it('but not one that only differs, or that agrees with the other version in a part of what sets them apart', () => {
    expect(mixUpsBetween(files('old', ['a', 'a']), files('new', ['b', 'c', 'b']), none).after).toEqual([expect.not.objectContaining({ otherVersion: expect.anything() as unknown })]);
    const half = { runs: [...files('new', ['b', 'b'], 'n').runs, run('half', 'a', 'n')], refused: [] };
    expect(mixUpsBetween(files('old', ['a', 'a'], 'm'), half, none).after).toEqual([expect.not.objectContaining({ otherVersion: expect.anything() as unknown })]);
  });
  const named = (letters: string) => mixUpsBetween(files('old', ['a', 'a', 'a', 'a']), files('new', [...letters]), none);
  it('does not depend on the order of the files', () => {
    for (const [letters, at] of [['aabb', [0, 1]], ['bbaa', [2, 3]]] as const) expect(named(letters)).toEqual({ before: [], after: [expect.objectContaining({ at, here: '"a"', others: '"b"', otherVersion: 'these' })] });
  });
  it('is not misled by a third kind of files, and names that too', () => {
    expect(named('bbbaac').after).toEqual([expect.objectContaining({ at: [3, 4], here: '"a"', others: '"b"', otherVersion: 'these' }), expect.not.objectContaining({ otherVersion: expect.anything() as unknown })]);
    expect(named('bbccdda').after).toEqual([expect.objectContaining({ at: [6], here: '"a"', others: 'different things', otherVersion: 'these' })]);
  });
  it('does not call a field different in which the others do not agree and one says the same', () => {
    const daily = (name: string, models: string) => ({ runs: [...models].map((model, at) => run(name + String(at), model, ['p', 'q', 'r', 'p'][at])), refused: [] });
    expect(mixUpsBetween(daily('old', 'aaa'), daily('new', 'bbba'), none).after).toEqual([expect.objectContaining({ at: [3], field: 'llm.model', also: [], otherVersion: 'these' })]);
  });
  it('keeps a file that agrees with its version somewhere apart from one of which that is not known', () => {
    const limited = (id: string, model: string, maxIterations?: number): SavedRun => { const one = run(id, model); return { ...one, recording: { ...one.recording, ...(maxIterations && { snapshot: { sharedState: { maxIterations } } }) } as never }; };
    const [was, is] = [[limited('1', 'a', 3), limited('2', 'a', 3)], [limited('3', 'b', 5), limited('4', 'b', 5), limited('5', 'b', 5), limited('6', 'a'), limited('7', 'a', 5)]];
    expect(mixUpsBetween({ runs: was!, refused: [] }, { runs: is!, refused: [] }, none).after.map(({ at, otherVersion }) => [at, otherVersion])).toEqual([[[3], 'these'], [[4], undefined]]);
  });
  it('names the few when most files describe the other version', () =>
    expect(named('aaab')).toEqual({ before: [], after: [expect.objectContaining({ at: [3], here: '"b"', others: '"a"', otherVersion: 'the others' })] }));
  it('does not take what fits the question for a difference, however often each was asked', () => {
    const fits = (name: string, questions: string) => ({ runs: [...questions].map((question, at) => run(name + String(at), 'a', 'm', { for: question }, question)), refused: [] });
    for (const [was, is] of [['nnnss', 'nnsss'], ['nnnnnsssss', 'sssssnnnnn'], ['ns', 'sn']] as const) expect(mixUpsBetween(fits('old', was), fits('new', is), none)).toEqual({ before: [], after: [], sameSetUp: { notCompared: [] } });
    // The same text at another question is a difference.
    const wrong = { runs: [...fits('new', 'nnss').runs, run('odd', 'a', 'm', { for: 's' }, 'n')], refused: [] };
    expect(mixUpsBetween(fits('old', 'nnss'), wrong, none)).not.toHaveProperty('sameSetUp');
  });
  it('takes the same question after something else for another one', () => {
    const asked = (id: string, first: string) => ({ ...run(id, 'a', 'm', { for: first }), before: [{ question: first }] });
    expect(mixUpsBetween({ runs: [asked('1', 'x'), asked('2', 'y')], refused: [] }, { runs: [asked('3', 'y'), asked('4', 'x')], refused: [] }, none).sameSetUp).toEqual({ notCompared: [] });
  });
  describe('with a system text', () => {
    const told = (id: string, question: string, system: string, source = 'base'): SavedRun => ({ ...run(id, 'a', 'm', {}, question), recording: { events: [{ type: 'agentfootprint.context.injected', payload: { slot: 'system-prompt', source, rawContent: system } }, { type: 'agentfootprint.stream.llm_start', payload: {} }] } });
    const all = (name: string, asked: string, system: (question: string, at: number) => string, source?: string) => ({ runs: [...asked].map((question, at) => told(name + String(at), question, system(question, at), source)), refused: [] });
    it('does not compare a file with those of other questions, when questions were asked more than once', () =>
      expect(mixUpsBetween(all('old', 'nnns', (q) => `Guess ${q}`), all('new', 'nnns', (q) => `Look ${q}`), none)).toEqual({ before: [], after: [] }));
    it('names the only field that differs, when no other file was asked the same', () => {
      const limited = (name: string, asked: string, limit: (question: string) => number, text: (question: string) => string) => { const { runs, refused } = all(name, asked, text); return { refused, runs: runs.map((one) => ({ ...one, recording: { ...one.recording, snapshot: { sharedState: { maxIterations: limit(one.question) } } } as never })) }; };
      for (const text of [() => 'x', (q: string) => `x ${q}`]) expect(mixUpsBetween(limited('old', 'nnss', () => 3, text), limited('new', 'nnnss', (q) => (q === 'n' ? 5 : 3), text), none).after).toEqual([expect.objectContaining({ at: [3, 4], field: 'maxIterations', here: '3', others: '5', also: [], otherVersion: 'these' })]);
    });
    it('finds a single old file also when every question was asked once', () =>
      expect(mixUpsBetween(all('old', 'nsew', () => 'Guess'), all('new', 'nsew', (_, at) => (at === 2 ? 'Guess' : 'Look')), none).after).toEqual([expect.objectContaining({ at: [2], field: 'systemText', here: '"Guess"', others: '"Look"', otherVersion: 'these' })]));
    it('names nothing that goes with the question in both, also when each was asked once', () => {
      const fitted = (q: string) => (q === 'e' ? 'Look' : 'Guess');
      expect(mixUpsBetween(all('old', 'nsew', fitted), all('new', 'wens', fitted), none)).toEqual({ before: [], after: [], sameSetUp: { notCompared: [] } });
    });
    it('names a single file with an old instruction too, when each was asked once', () =>
      expect(mixUpsBetween(all('old', 'nsew', () => 'Guess', 'instructions'), all('new', 'nsew', (_, at) => (at === 2 ? 'Guess' : 'Look'), 'instructions'), none).after).toEqual([expect.objectContaining({ at: [2], field: 'instructions and facts', here: '"Guess"', others: '"Look"' })]));
    it('compares a file with those of other questions when each was asked once', () =>
      expect(mixUpsBetween(all('old', 'nsew', () => 'Guess'), all('new', 'nsew', (_, at) => (at === 2 ? 'Think' : 'Look')), none).after).toEqual([expect.objectContaining({ at: [2], field: 'systemText', here: '"Think"', others: '"Look"' })]));
  });
  it('says of a question with old files only that they are in the wrong place, and not that both versions are the same there', () => {
    const asked = (name: string, models: string) => ({ runs: [...models].map((model, at) => run(name + String(at), model, 'm', {}, 'nnss'[at])), refused: [] });
    const cases = [{ id: 'north', runs: [{ runId: 'new0' }] }];
    const { after, sameSetUp } = mixUpsBetween(asked('old', 'aaaa'), asked('new', 'aabb'), { before: [], after: cases });
    expect([after.map(({ at, otherVersion }) => [at, otherVersion]), sameSetUp]).toEqual([[[[0, 1], 'these']], undefined]);
  });
  it('says when both describe the same, and what it could not compare', () => {
    expect(mixUpsBetween(files('old', ['a', 'a']), files('new', ['a', 'a', 'a']), none)).toEqual({ before: [], after: [], sameSetUp: { notCompared: [] } });
    const hides = { runs: [run('1', 'a', '[REDACTED]'), run('2', 'a', '[REDACTED]')], refused: [] };
    expect(mixUpsBetween(hides, hides, none).sameSetUp).toEqual({ notCompared: ['memories[0].retrieval'] });
  });
  it('does not say so when a field stands still in one version only, or when a single file says something else', () => {
    const steady = files('new', ['a', 'a', 'a']);
    const daily = { runs: ['1', '2', '3'].map((at) => run(at, 'a', 'm', { at })), refused: [] };
    for (const [was, is] of [[daily, steady], [steady, daily], [steady, files('x', ['b', 'b', 'c', 'c', 'd', 'd'])], [steady, files('x', ['a', 'a', 'b'])]] as const) expect(mixUpsBetween(was, is, none)).not.toHaveProperty('sameSetUp');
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
  it('is compared with runs of the same question when there are any, because a set-up may fit the question', () => {
    const fits = (id: string, question: string, text = question) => run(id, 'a', 'm', { for: text }, question);
    const asked = [fits('1', 'n'), fits('2', 'n'), fits('3', 'n'), fits('4', 's')];
    expect(otherSetUp(asked, fits('x', 's'))).toBeUndefined();
    expect(otherSetUp(asked, fits('x', 's', 'n'))).toMatchObject({ field: 'for', here: '"n"', others: '"s"' });
  });
  it('and for a new question, a text counts only when it was the same for all the others', () => {
    const told = (question: string, rawContent: string): SavedRun => ({ ...run(question, 'a', 'm', {}, question), recording: { events: [{ type: 'agentfootprint.context.injected', payload: { slot: 'system-prompt', source: 'base', rawContent } }, { type: 'agentfootprint.stream.llm_start', payload: {} }] } });
    expect(otherSetUp([told('n', 'for n'), told('n', 'for n'), told('s', 'for s')], told('e', 'for e'))).toBeUndefined();
    expect(otherSetUp([told('n', 'all'), told('s', 'all')], told('e', 'new'))).toMatchObject({ field: 'systemText' });
  });
  it('says nothing about what changed from run to run before', () => {
    const daily = ['1', '2', '3'].map((at) => run(at, 'a', 'm', { at }));
    expect(otherSetUp(daily, run('x', 'a', 'm', { at: '4' }))).toBeUndefined();
  });
});
