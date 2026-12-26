import { describe, expect, it } from 'vitest';

import type { CaseChange, Changes } from '../compare/index.js';
import type { CaseResult, Judged, Verdicts } from '../judge/index.js';
import { changesText, evaluationText } from './index.js';

const honesty = { standing: 'not-sure', reasons: ['coverage-gap'], warns: true };
const run = (caseId: string, result: Judged['result'], more: Partial<Judged> = {}): Judged => ({ caseId, runId: `${caseId}-1`, result, because: 'earned', why: `why ${caseId}`, ...more });
const one = (id: string, result: Judged['result'], more: Partial<Judged> = {}): CaseResult => ({ id, question: `${id}?`, result, runs: [run(id, result, more)] });
const verdicts = (more: Partial<Verdicts> = {}): Verdicts => ({
  cases: [], counts: { 'right': 1, 'wrong': 2, 'not tested': 3, 'contradiction': 4 }, honesty: { wrong: 5, warnedWhenWrong: 4, right: 3, warnedWhenRight: 2 }, refused: [], unmatched: [], ...more,
});

describe('an evaluation', () => {
  it('counts, sorts what needs a person first, and shows a warning beside its case', () => {
    const cases = [one('a', 'right'), one('b', 'not tested'), one('c', 'contradiction'), one('d', 'wrong', { honesty })];
    expect(evaluationText(verdicts({ cases })).split('\n')).toEqual([
      '4 cases: 1 right, 2 wrong, 3 not tested, 4 contradicting',
      'wrong         d (1 of 1): why d [honesty: coverage-gap]',
      'contradiction c (1 of 1): why c',
      'not tested    b (1 of 1): why b',
      'right         a (1 of 1): why a',
      'The honesty check warned about 4 of 5 wrong answers and 2 of 3 right ones.',
    ]);
  });

  it('names every file and run that was not judged', () => {
    expect(evaluationText(verdicts({ refused: [{ at: 1, why: 'not a saved recording' }], unmatched: ['x', 'y'] })).split('\n').slice(-2)).toEqual([
      'File 2 was not read: not a saved recording.',
      '2 runs asked a question that is in no case.',
    ]);
  });
});

describe('a comparison', () => {
  const change = (id: string, what: CaseChange['change'], more: Partial<CaseChange> = {}): CaseChange => ({ id, change: what, before: 'right', after: 'wrong', newWarnings: [], difference: { found: 'no', varying: [] }, ...more });
  const changes = (cases: readonly CaseChange[], more: Partial<Changes> = {}): Changes => ({
    before: verdicts(), after: verdicts(), cases, counts: { 'broke': 1, 'fixed': 0, 'still right': 2, 'still wrong': 0, 'cannot tell': 0 }, sharedPlaces: [], ...more,
  });
  const linesOf = (given: Changes): readonly string[] => changesText(given).split('\n');

  it('puts what broke first and leaves out what did not happen', () => {
    const lines = linesOf(changes([change('a', 'still right'), change('b', 'fixed'), change('c', 'still wrong'), change('d', 'cannot tell', { after: 'not tested' }), change('e', 'broke')]));
    expect(lines[0]).toBe('1 broke, 2 still right');
    expect(lines.slice(1).map((line) => line.split(':')[0])).toEqual(['broke       e', 'cannot tell d (right -> not tested)', 'still wrong c', 'fixed       b', 'still right a']);
  });

  it('says where a change may hide, but does not trouble a case that is still right', () => {
    const difference = { found: 'no', varying: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] } as const;
    const [, broke, right] = linesOf(changes([change('x', 'broke', { difference }), change('y', 'still right', { difference })]));
    expect(broke).toBe('broke       x: it differs only where the old runs differ too, so look there: a, b, c, d, e, and 2 more');
    expect(right).toBe('still right y: it differs only where the old runs differ too');
  });

  it('shows a new honesty warning, and a place only when several cases share it', () => {
    const lines = linesOf(changes([change('a', 'still right', { newWarnings: ['coverage-gap'] })], { sharedPlaces: [{ what: 'P', seenIn: ['a', 'b'] }, { what: 'Q', seenIn: ['a'] }] }));
    expect(lines.slice(1)).toEqual(['still right a: no difference in the record. New honesty warning: coverage-gap', '2 broken cases start at the same place, P: a, b']);
  });

  it('names what was left out of either version', () => {
    const [before, after] = [verdicts({ refused: [{ at: 0, why: 'not a saved recording' }] }), verdicts({ unmatched: ['x'] })];
    expect(linesOf(changes([], { before, after })).slice(1)).toEqual(['File 1 of the old version was not read: not a saved recording.', '1 run of the new version asked a question that is in no case.']);
  });
});
