import { describe, expect, it } from 'vitest';

import { evaluate, type CaseResult } from '../index.js';
import { runsOf } from '../../examples/siteAgent.js';
import { answersIn, columnIn, crashesIn, isSettled, toldIn } from './sides.js';

it('counts nothing for a question that was never asked', async () => {
  const { cases } = await evaluate({ cases: [{ id: 'a', question: 'a?', expect: { says: ['b'] } }], runs: [] });
  for (const sideOf of [answersIn, crashesIn, columnIn('honesty'), toldIn('honesty')]) expect(sideOf(cases[0]!)).toEqual({ right: 0, wrong: 0, unjudged: 0 });
});

it('takes an open answer for none when the agent was stopped before it was done, whatever a column said about it', async () => {
  const [run] = (await runsOf('good')) as { recording: { events: { type: string; payload: Record<string, unknown> }[] } }[];
  const { payload: asked } = run!.recording.events.find(({ type }) => type === 'agentfootprint.agent.turn_start')!;
  const cases = [{ id: 'a', question: String(asked['userPrompt']), expect: { unknown: true } }] as const;
  const { cases: [whole] } = await evaluate({ cases, runs: [run] });
  for (const { type, payload } of run!.recording.events) if (type === 'agentfootprint.agent.turn_end') payload['stoppedEarly'] = { why: 'limit' };
  const { cases: [stopped] } = await evaluate({ cases, runs: [run] });
  expect([whole!, stopped!].map((one) => [isSettled(one.runs[0]!), one.runs[0]!.stoppedEarly, crashesIn(one), toldIn('honesty')(one)])).toEqual([
    [true, undefined, { right: 1, wrong: 0, unjudged: 0 }, { right: 1, wrong: 0, unjudged: 0 }],
    [false, true, { right: 0, wrong: 0, unjudged: 1 }, { right: 1, wrong: 0, unjudged: 0 }],
  ]);
});

describe('what a column says counts only for a whole answer', () => {
  const one = (because: string, { result = 'not tested', verdict = 'bad', ...more }: Record<string, unknown> = {}) => ({ id: 'a', runs: [{ caseId: 'a', runId: 'r', because, result, why: 'w', ...more, cells: [{ column: 'c', verdict, why: 'w', ...(more['failed'] === true && { failed: true }) }] }] }) as unknown as CaseResult;
  const sides = (some: CaseResult): string => [columnIn('c')(some), toldIn('c')(some)].map((side) => (Object.entries(side).find(([, many]) => many > 0) ?? ['-'])[0]).join(', ');
  it.each([
    ['earned', 'wrong, right'], ['does-not-fit', 'wrong, right'], ['answer-unknown', 'wrong, right'], ['tool-not-used', 'wrong, right'], ['input-not-known', 'wrong, right'], ['other-input', 'wrong, right'], ['always-the-same', 'wrong, right'],
    ['failed', '-, -'], ['said-nothing', '-, -'],
    ['cut-off', 'unjudged, unjudged'], ['no-answer', 'unjudged, unjudged'], ['not-its-own-words', 'unjudged, unjudged'], ['cases-conflict', 'unjudged, unjudged'], ['turn-missing', 'unjudged, unjudged'], ['fact-missing', 'unjudged, unjudged'],
  ])('%s: %s', (because, found) => expect(sides(one(because))).toBe(found));
  it('nobody knows what it would have said when the agent was stopped, unless the answer is wrong already', () => {
    expect(sides(one('stopped-early', { stoppedEarly: true }))).toBe('unjudged, right');
    expect(sides(one('does-not-fit', { stoppedEarly: true, result: 'wrong' }))).toBe('wrong, right');
  });
  it('and nobody could say anything about an answer without a word, although it is wrong when the right one is known', () => {
    for (const answer of ['', ' \n']) for (const because of ['does-not-fit', 'said-nothing'] as const) expect(sides(one(because, { result: 'wrong', answer }))).toBe('-, -');
    expect(sides(one('does-not-fit', { result: 'wrong', answer: '', stoppedEarly: true }))).toBe('-, -');
    expect(sides(one('said-nothing', { answer: '', stoppedEarly: true }))).toBe('unjudged, unjudged');
    for (const because of ['cut-off', 'no-answer'] as const) expect(sides(one(because, { answer: '' }))).toBe('unjudged, unjudged');
    expect(sides(one('does-not-fit', { result: 'wrong', answer: 'no' }))).toBe('wrong, right');
  });
  it('nor when it broke down', () => expect(sides(one('earned', { result: 'right', verdict: 'cannot tell', failed: true }))).toBe('unjudged, unjudged'));
  it('and silence counts only where the run was judged', () => {
    expect(sides(one('earned', { result: 'right', verdict: 'cannot tell' }))).toBe('unjudged, wrong');
    expect(sides(one('tool-not-used', { verdict: 'cannot tell' }))).toBe('unjudged, -');
    expect(sides(one('stopped-early', { stoppedEarly: true, verdict: 'cannot tell' }))).toBe('unjudged, unjudged');
  });
});
