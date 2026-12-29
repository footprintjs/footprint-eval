import { describe, expect, it } from 'vitest';

import { withBefore } from './before.js';
import { earlierCalls, turnsIn } from './history.js';
import type { SavedRun } from './types.js';

const [user, says] = [(content: unknown) => ({ role: 'user', content }), (content: unknown, toolCalls?: readonly object[]) => ({ role: 'assistant', content, ...(toolCalls && { toolCalls }) })];
interface Told { readonly turn?: unknown; readonly history?: readonly object[]; readonly who?: object; readonly answer?: string; readonly window?: string; readonly memories?: readonly object[]; readonly state?: object; readonly more?: Partial<SavedRun> }
const run = (question: string, { turn, history = [user(question)], who = { conversationId: 'c' }, answer, window, memories = [], state = {}, more = {} }: Told): SavedRun => ({
  id: `${question}${String(turn)}`, question, ...(answer !== undefined && { answer }), ownWords: true, whole: true, failed: false, stoppedEarly: false, toolsUsed: [], recording: { events: [{ type: 'agentfootprint.agent.run_configured', payload: { memories, window } }], snapshot: { sharedState: { ...state, turnNumber: turn, history, runIdentity: who } } },
  ...more,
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
    expect(beforeOf([run('c', { turn: 3, history })])).toEqual([{ question: 'a', answer: 'It is 5.' }, { question: 'b', answer: '' }]);
  });
  it('does not take words for an answer that came with a call of a tool', () => expect(beforeOf([run('b', { turn: 2, history: [user('a'), says('Let me look.', [{ id: '1' }]), user('b')] })])).toEqual([{ question: 'a', answer: '' }]));
  it('comes from the other files when this one does not hold it all', () => {
    const [first, second] = [run('a', { turn: 1, answer: 'five' }), run('b', { turn: 2, answer: 'six' })];
    expect(beforeOf([first, second, run('c', { turn: 3, history: [user('b'), user('c')] })])).toEqual([{ question: 'a', answer: 'five' }, { question: 'b', answer: 'six' }]);
    expect(beforeOf([second, run('c', { turn: 3 })])).toEqual([undefined, { question: 'b', answer: 'six' }]);
  });
  it('believes its own file more than the others, because that is what the agent had before it', () => {
    const others = [run('x', { turn: 1, answer: 'six' }), run('y', { turn: 2, answer: 'seven' })];
    expect(beforeOf([...others, run('c', { turn: 3, history: [user('a'), says('five'), user('b'), says('eight'), user('c')] })])).toEqual([{ question: 'a', answer: 'five' }, { question: 'b', answer: 'eight' }]);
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
  it('is not known from a run that did not end, because the next question may have got its turn', () => {
    const last = run('b', { turn: 2 });
    for (const more of [{}, { answer: '5', failed: true }, { answer: '5', whole: false }]) {
      expect(beforeOf([run('a', { turn: 1, more }), last])).toEqual([undefined]);
      expect(beforeOf([run('x', { turn: 1, more }), run('a', { turn: 1, answer: '5' }), last])).toEqual([{ question: 'a', answer: '5' }]);
    }
  });
  it('has an answer that is not known, and not "none", when no file has it', () => {
    const last = run('b', { turn: 2 });
    expect(beforeOf([run('a', { turn: 1, more: { ownWords: false } }), last])).toEqual([{ question: 'a' }]);
    expect(beforeOf([run('a', { turn: 1, answer: '' }), last])).toEqual([{ question: 'a', answer: '' }]);
  });
  it('is not known when a part of it is hidden, or when it is not plain text', () => {
    expect(beforeOf([run('b', { turn: 2, history: [user('My name is [REDACTED]'), user('b')] })])).toEqual([undefined]);
    expect(beforeOf([run('b', { turn: 2, history: [user([{ type: 'image' }]), user('b')] })])).toEqual([undefined]);
  });
});

const episodic = { id: 'm', type: 'episodic', strategy: 'window' };
describe('the number of a turn', () => {
  const [told, armed] = [[user('a'), says('5'), user('b')], { honestyLayers: { answer: true } }];
  it('is worth nothing when the agent shortens long conversations, unless honesty is checked, also when a memory counts', () => {
    const first = run('a', { turn: 1, answer: '5' });
    const seen = (more: Omit<Told, 'turn'>) => beforeOf([first, run('b', { turn: 2, history: told, window: 'sliding-window', ...more })]);
    expect(seen({})).toEqual([undefined]);
    expect(seen({ state: armed })).toEqual([{ question: 'a', answer: '5' }]);
    // A memory does not count a turn that crashed, and finds no conversation without a name.
    for (const state of [{ memoryInjection_m: ['x'] }, { memoryInjection_m: [] }, {}]) expect(seen({ memories: [episodic], history: [user('b')], state })).toEqual([undefined]);
    expect(seen({ memories: [episodic], history: [user('b')], state: { ...armed, memoryInjection_m: [] } })).toEqual([{ question: 'a', answer: '5' }]);
    expect(beforeOf([run('a', { turn: 1, window: 'sliding-window' })])).toEqual([]);
    expect(beforeOf([run('x', { turn: 1, answer: '5' }), run('b', { turn: 2, answer: '6', window: 'own' }), run('c', { turn: 3 })])).toEqual([{ question: 'x', answer: '5' }, undefined]);
  });
  it('of a memory that may keep nothing is still worth something while honesty is checked, also when the agent shortens', () => {
    const facts = { id: 'm', type: 'semantic', strategy: 'extract' };
    const [first, second] = [run('a', { turn: 1, answer: '5', memories: [facts], window: 'own', state: armed }), run('b', { turn: 2, memories: [facts], window: 'own', state: { ...armed, memoryInjection_m: ['x'] } })];
    expect(beforeOf([first, second])).toEqual([{ question: 'a', answer: '5' }]);
    expect(beforeOf([first, run('c', { turn: 2, answer: '6', memories: [facts], window: 'own', state: armed }), second])).toEqual([undefined]);
    expect(beforeOf([first, run('b', { turn: 2, memories: [facts], window: 'own' })])).toEqual([undefined]);
  });
  const seenWith = (memory: object) => beforeOf([run('b', { turn: 2, history: told, window: 'own', memories: [memory], state: { memoryInjection_m: ['x'] } })]);
  it('is not the first one when any memory reminded the agent of something, and documents are no memory', () => {
    const first = (memory: object) => beforeOf([run('b', { turn: 1, memories: [memory], state: { memoryInjection_m: ['x'] } })]);
    expect([first(episodic), first({ ...episodic, flavor: 'memory' }), first({ id: 'm', type: 'semantic', strategy: 'top-k', flavor: 'rag' })]).toEqual([[undefined], [undefined], []]);
    // Nor do they count the turns of an agent that shortens long conversations.
    expect(seenWith({ id: 'm', type: 'episodic', strategy: 'window', flavor: 'rag' })).toEqual([undefined]);
  });
  it('is right in a first turn without a memory, and wherever nothing is shortened, also when another talk had the same name', () => {
    expect(withBefore([run('a', { turn: 1, answer: '5', window: 'own' }), run('x', { turn: 1, answer: '6', window: 'own' })]).map(({ before }) => before)).toEqual([[], []]);
    expect(beforeOf([run('x', { turn: 2, answer: '6' }), run('b', { turn: 2, history: told })])).toEqual([{ question: 'a', answer: '5' }]);
  });
  it('is no proof that the file holds every turn when it holds more questions than that', () => {
    const last = run('b', { turn: 2, history: [...told, user('[something new that the library says in the place of the person')] });
    expect(beforeOf([last])).toEqual([undefined]);
    expect(beforeOf([run('a', { turn: 1, answer: '5' }), last])).toEqual([{ question: 'a', answer: '5' }]);
  });
  it('gives no turns where it says nothing', () => {
    expect(turnsIn(run('b', { turn: 2, history: told, window: 'own' }).recording)).toBeUndefined();
    expect(turnsIn(run('b', { turn: 2, history: told, window: 'own', state: armed }).recording)).toHaveLength(2);
  });
  it('is no proof when a message of the library makes up for a question that is gone', () => {
    const history = [user('b'), says('6'), user('[budget exhausted, answer now]'), says('6'), user('c')];
    expect(beforeOf([run('c', { turn: 3, history, window: 'token-budget', state: armed })])).toEqual([undefined, undefined]);
    expect(beforeOf([run('c', { turn: 3, history })])).toEqual([{ question: 'b', answer: '6' }]);
  });
  it('does not say that an answer was none when it may have been taken out', () =>
    expect(beforeOf([run('b', { turn: 2, history: [user('a'), user('b')], window: 'own', state: armed })])).toEqual([{ question: 'a' }]));
  it('is not believed without the event that says how the agent was built', () => {
    const more = { recording: { events: [], snapshot: { sharedState: { turnNumber: 2, history: told } } } };
    expect(beforeOf([run('b', { more })])).toEqual([undefined]);
  });
  it.each([['[dropped history: 4 messages]'], ['[compacted history: they asked about a]']])('nor when something stands there in place of what is gone: %s', (note) => {
    expect(beforeOf([run('b', { turn: 2, history: [user(note), user('b')] })])).toEqual([undefined]);
    expect(beforeOf([run('c', { turn: 3, history: [user(note), user('a'), user('b'), user('c')], window: 'own', state: armed })])).toEqual([undefined, undefined]);
  });
  it.each([[{ id: 'm', type: 'semantic', strategy: 'extract' }], [{ id: 'm', type: 'narrative', strategy: 'extract' }], [{ id: 'm', type: 'semantic', strategy: 'top-k' }], [{ id: 'm', type: 'episodic', strategy: 'extract' }], [{ id: 'm', type: 'episodic' }]])('may be too low when a memory does not store every turn: %j', (memory) => {
    const nothing = { memoryInjection_m: [] };
    const kept = (question: string, turn: number, state: object = nothing) => run(question, { turn, memories: [memory], state, answer: 'x' });
    expect(beforeOf([kept('a', 1)])).toEqual([]);
    expect(withBefore([kept('a', 1), kept('b', 1)]).map(({ before }) => before)).toEqual([[undefined], [undefined]]);
    expect(beforeOf([kept('b', 1, { memoryInjection_m: [{ role: 'system', content: 'a name' }] })])).toEqual([undefined]);
    expect(beforeOf([kept('b', 1, {})])).toEqual([undefined]);
    expect(beforeOf([run('a', { turn: 1, memories: [memory], state: nothing, window: 'own' })])).toEqual([]);
    expect(beforeOf([kept('a', 1), kept('b', 2)])).toEqual([{ question: 'a', answer: 'x' }]);
    expect(beforeOf([kept('a', 1), kept('b', 2), kept('c', 2)])).toEqual([undefined]);
    expect(beforeOf([run('c', { turn: 2, history: told, memories: [memory], state: { memoryInjection_m: ['x'] } })])).toEqual([undefined]);
    expect(beforeOf([kept('a', 1), run('b', { turn: 1, memories: [memory, episodic], state: nothing })])).toEqual([]);
  });
});

describe('what the tools returned before', () => {
  const tool = (id: string, content: string, more: object = { toolResultExecution: 'returned' }) => ({ role: 'tool', toolCallId: id, toolName: 'look', content, ...more });
  const callsIn = (messages: readonly object[], turn = 2) => earlierCalls(run('b', { turn, history: [user('a'), ...messages, user('b'), tool('9', 'of this turn')] }).recording);
  it('is what the agent got then, with what it had asked for, and nothing of this turn', () =>
    expect(callsIn([says('', [{ id: '1', args: { site: 'East' } }, { id: '2' }]), tool('1', '5'), tool('2', '6')])).toEqual([{ tool: 'look', input: { site: 'East' }, returned: '5' }, { tool: 'look', returned: '6' }]));
  it.each([[{ toolResultExecution: 'threw', outcome: 'failed' }], [{ toolResultExecution: 'not-entered', outcome: 'refused' }], [{ toolResultExecution: 'returned', outcome: 'failed' }]])('leaves out one that did not work: %j', (more) => expect(callsIn([tool('1', '5', more)])).toEqual([]));
  it.each([['partial'], ['absent'], ['success']])('keeps one that worked and says "%s"', (outcome) => expect(callsIn([tool('1', '5', { toolResultExecution: 'returned', outcome })])).toHaveLength(1));
  it('is not known when the file does not hold every turn', () => expect(callsIn([], 3)).toBeUndefined());
  it('nor when it does not say whether a result reached the agent, as without the honesty layers', () => expect(callsIn([tool('1', '5'), tool('2', '6', {})])).toBeUndefined());
  it('nor in a later turn of an agent that shortens long conversations, because a result may be gone', () => {
    const [state, window] = [{ honestyLayers: { answer: true } }, 'sliding-window'];
    expect(earlierCalls(run('b', { turn: 2, history: [user('a'), user('b')], window, state }).recording)).toBeUndefined();
    expect(earlierCalls(run('b', { turn: 1, window, state }).recording)).toEqual([]);
  });
  it('nor when a memory gave the agent something from before', () => {
    const [memories, recalled] = [[{ id: 'm', type: 'semantic', strategy: 'extract' }], { memoryInjection_m: ['x'] }];
    expect(earlierCalls(run('b', { turn: 1, memories, state: recalled }).recording)).toBeUndefined();
    expect(earlierCalls(run('b', { turn: 1, memories, state: { memoryInjection_m: [] } }).recording)).toEqual([]);
  });
});
