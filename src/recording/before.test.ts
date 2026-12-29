import { describe, expect, it } from 'vitest';

import { withBefore } from './before.js';
import { earlierCalls } from './history.js';
import type { SavedRun } from './types.js';

const [user, says] = [(content: unknown) => ({ role: 'user', content }), (content: unknown, toolCalls?: readonly object[]) => ({ role: 'assistant', content, ...(toolCalls && { toolCalls }) })];
interface Told { readonly turn?: unknown; readonly history?: readonly object[]; readonly who?: object; readonly answer?: string }
const run = (question: string, { turn, history = [user(question)], who = { conversationId: 'c' }, answer }: Told): SavedRun => ({
  id: `${question}${String(turn)}`, question, ...(answer !== undefined && { answer }), ownWords: true, whole: true, failed: false, stoppedEarly: false, toolsUsed: [], recording: { events: [], snapshot: { sharedState: { turnNumber: turn, history, runIdentity: who } } },
});
const beforeOf = (runs: readonly SavedRun[], at = runs.length - 1) => withBefore(runs)[at]!.before;

describe('what was asked before', () => {
  it('is nothing in the first turn, and not known when the file has no number', () => {
    expect(beforeOf([run('a', { turn: 1 })])).toEqual([]);
    for (const turn of [undefined, 0, 1.5, '2']) expect(withBefore([run('a', { turn })])[0]).not.toHaveProperty('before');
  });
  it('is not known when the number cannot be true, and the other files are read all the same', () => {
    const runs = withBefore([run('a', { turn: 1 }), run('b', { turn: 1e15 })]);
    expect(runs.map(({ before }) => before)).toEqual([[], [undefined]]);
  });
  it('comes out of the file itself, with the last thing the agent said as the answer', () => {
    const history = [user('a'), says('Let me look.', [{ id: '1' }]), { role: 'tool', content: '5' }, says('It is 5.'), user('b'), says('', [{ id: '2' }]), user('c')];
    expect(beforeOf([run('c', { turn: 3, history })])).toEqual([{ question: 'a', answer: 'It is 5.' }, { question: 'b' }]);
  });
  it('does not take words for an answer that came with a call of a tool', () => expect(beforeOf([run('b', { turn: 2, history: [user('a'), says('Let me look.', [{ id: '1' }]), user('b')] })])).toEqual([{ question: 'a' }]));
  it('comes from the other files when this one does not hold it all', () => {
    const [first, second] = [run('a', { turn: 1, answer: 'five' }), run('b', { turn: 2 })];
    expect(beforeOf([first, second, run('c', { turn: 3, history: [user('b'), user('c')] })])).toEqual([{ question: 'a', answer: 'five' }, { question: 'b' }]);
    expect(beforeOf([second, run('c', { turn: 3 })])).toEqual([undefined, { question: 'b' }]);
  });
  it.each([[{ conversationId: 'd' }], [{ conversationId: 'c', principal: 'Ana' }], [{ conversationId: 'c', tenant: 'x' }]])('never comes from another conversation: %j', (who) => expect(beforeOf([run('a', { turn: 1, who }), run('b', { turn: 2 })])).toEqual([undefined]));
  it.each([[{}], [{ principal: 'Ana' }], [{ conversationId: '' }], [{ conversationId: 5 }], [{ conversationId: '[REDACTED]' }], [{ conversationId: 'c', tenant: '[REDACTED]' }]])('is not known when the files do not say which conversation it is: %j', (who) =>
    expect(beforeOf([run('a', { turn: 1, who }), run('b', { turn: 2, who })])).toEqual([undefined]));
  it('is what all files of one turn agree on', () => {
    const last = run('b', { turn: 2 });
    expect(beforeOf([run('a', { turn: 1, answer: '5' }), run('a', { turn: 1, answer: '5' }), last])).toEqual([{ question: 'a', answer: '5' }]);
    expect(beforeOf([run('a', { turn: 1, answer: '5' }), run('a', { turn: 1, answer: '6' }), last])).toEqual([{ question: 'a' }]);
    expect(beforeOf([run('a', { turn: 1 }), run('x', { turn: 1 }), last])).toEqual([undefined]);
  });
  it('is not known when a part of it is hidden, or when it is not plain text', () => {
    expect(beforeOf([run('b', { turn: 2, history: [user('My name is [REDACTED]'), user('b')] })])).toEqual([undefined]);
    expect(beforeOf([run('b', { turn: 2, history: [user([{ type: 'image' }]), user('b')] })])).toEqual([undefined]);
  });
});

describe('what the tools returned before', () => {
  const tool = (id: string, content: string, more: object = { toolResultExecution: 'returned' }) => ({ role: 'tool', toolCallId: id, toolName: 'look', content, ...more });
  const callsIn = (messages: readonly object[], turn = 2) => earlierCalls(run('b', { turn, history: [user('a'), ...messages, user('b'), tool('9', 'of this turn')] }).recording);
  it('is what the agent got then, with what it had asked for, and nothing of this turn', () =>
    expect(callsIn([says('', [{ id: '1', args: { site: 'East' } }, { id: '2' }]), tool('1', '5'), tool('2', '6')])).toEqual([{ tool: 'look', input: { site: 'East' }, returned: '5' }, { tool: 'look', returned: '6' }]));
  it.each([[{ toolResultExecution: 'threw', outcome: 'failed' }], [{ toolResultExecution: 'not-entered', outcome: 'refused' }], [{ toolResultExecution: 'returned', outcome: 'failed' }], [{}]])('leaves out one that did not work: %j', (more) => expect(callsIn([tool('1', '5', more)])).toEqual([]));
  it.each([['partial'], ['absent'], ['success']])('keeps one that worked and says "%s"', (outcome) => expect(callsIn([tool('1', '5', { toolResultExecution: 'returned', outcome })])).toHaveLength(1));
  it('is not known when the file does not hold every turn', () => expect(callsIn([], 3)).toBeUndefined());
});
