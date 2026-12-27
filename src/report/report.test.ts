import { describe, expect, it } from 'vitest';

import type { CaseChange, Changes } from '../compare/index.js';
import type { CaseResult, Judged, Verdicts } from '../judge/index.js';
import { changesText, evaluationText } from './index.js';

const honesty = { standing: 'not-sure', reasons: ['coverage-gap'], warns: true };
const run = (caseId: string, result: Judged['result'], more: Partial<Judged> = {}): Judged => ({ caseId, runId: `${caseId}-1`, result, because: 'earned', why: `why ${caseId}`, cells: [], ...more });
const one = (id: string, result: Judged['result'], more: Partial<Judged> = {}): CaseResult => ({ id, question: `${id}?`, result, runs: [run(id, result, more)] });
const verdicts = (more: Partial<Verdicts> = {}): Verdicts => ({
  cases: [], columns: [], counts: { 'right': 1, 'wrong': 2, 'not tested': 3, 'contradiction': 4 }, honesty: { wrong: 5, warnedWhenWrong: 4, right: 3, warnedWhenRight: 2 }, refused: [], unmatched: [], ...more,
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

  it('counts one case as one case', () => expect(evaluationText(verdicts({ cases: [one('a', 'right')] }))).toMatch(/^1 case: /));

  it('names every file and run that was not judged', () => {
    expect(evaluationText(verdicts({ refused: [{ at: 1, why: 'not a saved recording' }], unmatched: ['x', 'y'] })).split('\n').slice(-2)).toEqual([
      'File 2 was not read: not a saved recording.',
      '2 runs asked a question that is in no case.',
    ]);
  });
});

describe('nothing in a file can add a line to a report, or steer the screen', () => {
  const evil = 'x\nright y\r\u001b[2K\u0085\u009b\u2028\u2029\u202e\u2066\u200f';
  const isClean = (text: string, lines: number) => {
    expect(text.split('\n')).toHaveLength(lines);
    expect(text).not.toMatch(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069\u200e\u200f]/);
  };
  it('an evaluation', () => {
    const cells = [{ column: evil, verdict: 'bad', word: 'bad', why: evil }] as const;
    const cases = [{ ...one(evil, 'wrong', { why: evil, honesty: { ...honesty, reasons: [evil] }, cells }) }];
    const columns = [{ name: evil, sameEveryTime: false, counts: { 'good': 0, 'bad': 1, 'cannot tell': 0 }, failed: 0 }];
    isClean(evaluationText(verdicts({ cases, columns, refused: [{ at: 0, why: evil as never }] })), 5);
  });
  it('a comparison', () => {
    const difference = { found: 'yes', step: 1, of: 1, event: evil, field: evil, before: evil, after: evil, place: evil, varying: [evil], afterTheModel: true } as const;
    const text = changesText({
      before: verdicts(), after: verdicts(), counts: { 'broke': 1, 'fixed': 0, 'still right': 0, 'still wrong': 0, 'cannot tell': 0 }, sharedPlaces: [{ what: evil, seenIn: [evil, evil] }],
      cases: [{ id: evil, change: 'broke', before: 'right', after: 'wrong', runs: { before: { right: 1, wrong: 0, notTested: 0 }, after: { right: 0, wrong: 1, notTested: 0 } }, newWarnings: [evil], columns: [{ column: evil, change: 'worse', before: { good: 1, bad: 0, cannotTell: 0 }, after: { good: 0, bad: 1, cannotTell: 0 } }], difference }],
    });
    isClean(text, 3);
    expect(text).toContain('x\\u{a}right y\\u{d}\\u{1b}[2K');
  });
});

describe('a comparison', () => {
  const change = (id: string, what: CaseChange['change'], more: Partial<CaseChange> = {}): CaseChange => ({ id, change: what, before: 'right', after: 'wrong', runs: { before: { right: 5, wrong: 0, notTested: 0 }, after: { right: 1, wrong: 4, notTested: 0 } }, newWarnings: [], columns: [], difference: { found: 'no', varying: [] }, ...more });
  const changes = (cases: readonly CaseChange[], more: Partial<Changes> = {}): Changes => ({
    before: verdicts(), after: verdicts(), cases, counts: { 'broke': 1, 'fixed': 0, 'still right': 2, 'still wrong': 0, 'cannot tell': 0 }, sharedPlaces: [], ...more,
  });
  const linesOf = (given: Changes): readonly string[] => changesText(given).split('\n');

  it('puts what broke first and leaves out what did not happen', () => {
    const lines = linesOf(changes([change('a', 'still right'), change('b', 'fixed'), change('c', 'still wrong'), change('d', 'cannot tell', { after: 'not tested' }), change('e', 'broke')]));
    expect(lines[0]).toBe('5 cases: 1 broke, 2 still right');
    expect(lines.slice(1).map((line) => line.split(' (')[0])).toEqual(['broke       e', 'cannot tell d', 'still wrong c', 'fixed       b', 'still right a']);
  });

  it('always shows how many runs were right, and says when it may be chance', () => {
    const lines = linesOf(changes([change('a', 'broke', { mayBeChance: true }), change('b', 'broke', { mayBeChance: false }), change('c', 'still right')], { counts: { 'broke': 2, 'fixed': 0, 'still right': 1, 'still wrong': 0, 'cannot tell': 0 } }));
    expect(lines).toEqual([
      '3 cases: 2 broke (1 may be chance), 1 still right',
      'broke       a (5 of 5 right before, 1 of 5 now, may be chance): nothing new in the compared steps',
      'broke       b (5 of 5 right before, 1 of 5 now): nothing new in the compared steps',
      'still right c (5 of 5 right before, 1 of 5 now): nothing new in the compared steps',
    ]);
  });

  it('never hides a run that showed nothing', () => {
    const none = { right: 0, wrong: 0, notTested: 0 };
    expect(linesOf(changes([change('c', 'cannot tell', { after: 'not tested', runs: { before: { right: 5, wrong: 0, notTested: 0 }, after: none } })]))[1]).toMatch(/^cannot tell c \(5 of 5 right before, not tested now\): /);
    const runs = { before: { right: 0, wrong: 0, notTested: 2 }, after: { right: 1, wrong: 1, notTested: 1 } };
    const contradiction = { before: { right: 0, wrong: 0, notTested: 0 }, after: { right: 0, wrong: 0, notTested: 0 } };
    const [, one, two] = linesOf(changes([change('a', 'cannot tell', { before: 'not tested', runs }), change('b', 'cannot tell', { before: 'contradiction', after: 'contradiction', runs: contradiction })]));
    expect(one).toBe('cannot tell a (0 of 0 right before and 2 not tested, 1 of 2 now and 1 not tested): nothing new in the compared steps');
    expect(two).toBe('cannot tell b (contradiction before, contradiction now): nothing new in the compared steps');
  });

  it('says when only the answer itself differs, and where to look before it', () => {
    const answer = (varying: readonly string[]) => ({ found: 'yes', step: 3, of: 4, event: 'agent.turn_end', field: 'finalContent', before: '"5"', after: '"7"', place: 'agent.turn_end finalContent', varying, afterTheModel: true }) as const;
    const [, a, b, c] = linesOf(changes([change('a', 'broke', { difference: answer(['P']) }), change('b', 'broke', { difference: answer([]) }), change('c', 'broke', { difference: { ...answer(['P']), event: 'x', field: 'y', afterTheModel: false } })]));
    expect(a).toContain('): first difference at step 3 of 4, agent.turn_end finalContent: "5" -> "7". That is the answer or follows from it, not where the change started. Before it, look at what differs between the old runs too: P');
    expect(b).toContain('"5" -> "7". That is the answer or follows from it. Nothing before it differs in the compared steps');
    expect(c).toContain('x y: "5" -> "7". Before it, look at what differs between the old runs too: P');
  });

  it('says where a change may hide, but does not trouble a case that is still right', () => {
    const difference = { found: 'no', varying: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] } as const;
    const [, broke, right] = linesOf(changes([change('x', 'broke', { difference }), change('y', 'still right', { difference })]));
    expect(broke).toBe('broke       x (5 of 5 right before, 1 of 5 now): it differs only where the old runs differ too, so look there: a, b, c, d, e, and 2 more');
    expect(right).toBe('still right y (5 of 5 right before, 1 of 5 now): it differs only where the old runs differ too');
  });

  it('shows a new honesty warning, and a place only when several cases share it', () => {
    const lines = linesOf(changes([change('a', 'still right', { newWarnings: ['coverage-gap'] })], { sharedPlaces: [{ what: 'P', seenIn: ['a', 'b'] }, { what: 'Q', seenIn: ['a'] }] }));
    expect(lines.slice(1)).toEqual(['still right a (5 of 5 right before, 1 of 5 now): nothing new in the compared steps. New honesty warning: coverage-gap', '2 broken cases start at the same place, P: a, b']);
  });

  it('names what was left out of either version', () => {
    const [before, after] = [verdicts({ refused: [{ at: 0, why: 'not a saved recording' }] }), verdicts({ unmatched: ['x'] })];
    expect(linesOf(changes([], { before, after })).slice(1)).toEqual(['File 1 of the old version was not read: not a saved recording.', '1 run of the new version asked a question that is in no case.']);
  });
});
