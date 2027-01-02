/** Whose is a step, and in which order do the steps of several agents come? Written by hand, so that every mixture can be tried. */
import { describe, expect, it } from 'vitest';

import { inOrder, placesIn, type RecordedEvent } from './index.js';

const event = (type: string, subflowPath: readonly string[] = [], runtimeStageId = 'x#1', payload: unknown = {}): RecordedEvent => ({ type: `agentfootprint.${type}`, meta: { subflowPath, runtimeStageId }, payload });
const end = (...at: readonly string[]) => event('runner.outcome', [], 'runner-outcome#0', { models: at.map((one) => ({ at: one, model: 'm' })) });
const whose = (events: readonly RecordedEvent[]) => events.slice(0, -1).map((one) => placesIn(events)(one).at);

describe('whose a step is', () => {
  it('follows from where it lies, as deep as an agent lies there', () => {
    expect(whose([event('stream.llm_start', ['step-1']), event('memory.written', ['step-1', 'final', 'sf-memory-write-a']), event('a', ['shop', 'step-2', 'sf-tools']), event('a', ['shop']), event('a', ['step-10']), event('a'), end('step-1', 'shop/step-2')])).toEqual(['step-1', 'step-1', 'shop/step-2', '', '', '']);
  });
  it('follows from its step for a model that joins the branches, and not for what the flowchart says about them', () => {
    expect(whose([event('stream.llm_start', [], 'merge#41'), event('composition.merge_end', [], 'merge#41'), event('a', [], 'merged#1'), end('left', 'merge')])).toEqual(['merge', '', '']);
  });
  it('is everything for one agent, and for a single call of a model', () => {
    expect(whose([event('a', ['tool', 'step-1']), event('b')])).toEqual(['']);
    expect(whose([event('a', ['x']), end('.')])).toEqual(['']);
  });
  it('is still told apart when the file hides its agents', () => {
    const hidden = event('runner.outcome', [], 'runner-outcome#0', { redacted: true });
    expect(whose([event('a', ['left', 'sf-tools']), event('a', ['right', 'final']), event('a'), hidden])).toEqual(['left', 'right', '']);
  });
  it('does not fall over a damaged place', () => {
    expect(whose([{ type: 'a' }, { type: 'a', meta: null as never }, { type: 'a', meta: { subflowPath: 'left' as never } }, end('left')])).toEqual(['', '', '']);
  });
});

describe('the order', () => {
  const names = (events: readonly RecordedEvent[]) => inOrder(events).slice(0, -1).map(({ type, at = '' }) => `${at}:${type.replace('agentfootprint.', '')}`);
  const [l1, l2, r1, r2] = [event('one', ['left']), event('two', ['left', 'sf-x']), event('one', ['right']), event('two', ['right'])];
  const expected = [':enter', 'left:one', 'left:two', 'right:one', 'right:two', ':exit'];
  it.each([[[l1, l2, r1, r2]], [[r1, r2, l1, l2]], [[l1, r1, l2, r2]], [[r1, l1, r2, l2]]])('is the same however two that work side by side were mixed: %#', (mixed) => {
    expect(names([event('enter'), ...mixed, event('exit'), end('left', 'right')])).toEqual(expected);
  });
  it('keeps the rounds of a loop apart, also when agents work side by side in each', () => {
    const [left, right, turn] = [event('a', ['body', 'left']), event('a', ['body', 'right']), event('iteration', ['body'])];
    expect(names([turn, right, left, turn, left, right, end('body/left', 'body/right')])).toEqual([':iteration', 'body/left:a', 'body/right:a', ':iteration', 'body/left:a', 'body/right:a']);
  });
  it('leaves one agent as it is, down to the last step', () => {
    const events = [r1, l1, event('x')];
    expect(inOrder(events)).toBe(events);
  });
  it('loses nothing', () => {
    const events = [event('enter'), r1, l1, l1, event('odd', ['elsewhere']), r2, l2, event('exit'), end('left', 'right')];
    expect(inOrder(events).map(({ at: _, ...one }) => JSON.stringify(one)).sort()).toEqual(events.map((one) => JSON.stringify(one)).sort());
  });
});
