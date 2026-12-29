import { describe, expect, it } from 'vitest';

import { finalText } from './answer.js';
import { isHidden } from './hidden.js';
import { toolCalls, toolsThatWorked, workedCalls } from './tools.js';

describe('the model’s own words', () => {
  it.each([
    ['nothing was added', 'It is 5.', 'It is 5.', { answer: 'It is 5.', ownWords: true }],
    ['notes were added', 'It is 5.\n\n---\n\nNot sure', 'It is 5. ', { answer: 'It is 5.', ownWords: true }],
    ['the model said nothing', 'Not sure — it stopped', '', { answer: '', ownWords: true }],
    ['another text was handed out', 'Withheld.', 'It is 5.', { ownWords: false }],
    ['the text only starts alike', 'It is 50.', 'It is 5', { ownWords: false }],
    ['the file does not hold them', 'It is 5.', undefined, { ownWords: false }],
    ['the run never ended', undefined, 'It is', { ownWords: true }],
  ])('%s', (_, delivered, model, expected) => expect(finalText(delivered, model)).toEqual(expected));
});

describe('tools that worked', () => {
  const call = (end: object) => [
    { type: 'agentfootprint.stream.tool_start', payload: { toolCallId: 'c', toolName: 'look' } },
    { type: 'agentfootprint.stream.tool_end', payload: { toolCallId: 'c', result: 'x', ...end } },
  ];
  it.each([{}, { entered: true }, { status: 'success' }])('count when they end with %j', (end) => expect(toolsThatWorked(call(end))).toEqual(['look']));
  it.each([{ error: true }, { entered: false }, { notExecuted: true }, { notDispatched: { reason: 'paused' } }, { status: 'failure' }, { status: 'a new word' }])('do not count when they end with %j', (end) =>
    expect(toolsThatWorked(call(end))).toEqual([]));
});

describe('what a tool was asked for, and what it gave back', () => {
  const start = (id: string, args?: unknown) => ({ type: 'agentfootprint.stream.tool_start', payload: { toolCallId: id, toolName: 'look', args } });
  const end = (id: string, more: object) => ({ type: 'agentfootprint.stream.tool_end', payload: { toolCallId: id, ...more } });
  it('is there for every call that worked, and for no other', () =>
    expect(workedCalls([start('1', { site: 'East' }), start('2', { site: 'West' }), end('2', { result: 5 }), end('1', { result: 'no power', error: true }), start('3', { site: 'North' })])).toEqual([{ tool: 'look', input: { site: 'West' }, returned: 5 }]));
  it('belongs to the newest call when a model numbers its calls anew', () =>
    expect(workedCalls([start('1', 'a'), end('1', { result: 1 }), start('1', 'b'), end('1', { result: 2 })])).toEqual([{ tool: 'look', input: 'a', returned: 1 }, { tool: 'look', input: 'b', returned: 2 }]));
  it('is left out where the recording does not hold it', () => expect(workedCalls([start('1'), end('1', {})])).toStrictEqual([{ tool: 'look' }]));
  it.each([['withheld'], [null], [{ heat: 5 }]])('is what the model read, %j, and never what a rule kept from it', (modelResult) =>
    expect(workedCalls([start('1', {}), end('1', { result: 'a secret', modelResult })])).toEqual([{ tool: 'look', input: {}, returned: modelResult }]));
  it('names the parts of the input that a rule changed', () => {
    expect(workedCalls([start('1', { site: 'East' }), end('1', { result: 1, changedArgKeys: ['site'] })])).toEqual([{ tool: 'look', input: { site: 'East' }, changed: ['site'], returned: 1 }]);
    expect(workedCalls([start('1', { site: 'East' }), end('1', { result: 1, changedArgKeys: [] })])).toEqual([{ tool: 'look', input: { site: 'East' }, returned: 1 }]);
  });
  it.each([['[REDACTED]'], [['[REDACTED]']], [['page', 'si[REDACTED]']], [[5]]])('does not claim to know the input when the names of the changed parts read %j', (changedArgKeys) =>
    expect(workedCalls([start('1', { site: 'East' }), end('1', { result: 1, changedArgKeys })])).toEqual([{ tool: 'look', returned: 1 }]));
  it('does not claim to know the input of a call that waited for a person, but that of a later one', () => {
    const answered = { type: 'agentfootprint.pause.resume', payload: {} };
    expect(workedCalls([start('1', 'a'), end('1', { result: 1 }), start('2', 'b'), answered, end('2', { result: 2 }), start('3', 'c'), end('3', { result: 3 })])).toEqual([{ tool: 'look', input: 'a', returned: 1 }, { tool: 'look', returned: 2 }, { tool: 'look', input: 'c', returned: 3 }]);
  });
});

describe('every call of a tool', () => {
  const asks = { type: 'agentfootprint.stream.llm_start' };
  const start = (toolCallId: string, toolName: string) => ({ type: 'agentfootprint.stream.tool_start', payload: { toolCallId, toolName } });
  const end = (toolCallId: string, more: object = {}) => ({ type: 'agentfootprint.stream.tool_end', payload: { toolCallId, ...more } });

  it('is listed in the order they started, with the reply that asked for it', () => {
    expect(toolCalls([asks, start('1', 'a'), end('1'), start('2', 'b'), end('2', { error: true }), asks, asks, start('3', 'a'), end('3')])).toEqual([
      { tool: 'a', end: 'worked', reply: 0 }, { tool: 'b', end: 'failed', reply: 0 }, { tool: 'a', end: 'worked', reply: 1 },
    ]);
  });
  it('has no result when it never ended', () => expect(toolCalls([asks, start('1', 'a')])).toEqual([{ tool: 'a', end: 'no result', reply: 0 }]));
  it('is told apart from an older one with the same id, because some models number their calls anew in every reply', () => {
    expect(toolCalls([asks, start('1', 'a'), end('1', { error: true }), asks, start('1', 'b'), end('1')]).map(({ tool, end: how }) => [tool, how])).toEqual([['a', 'failed'], ['b', 'worked']]);
  });
});

it('a run is hidden when its recording says so, or its question or a tool is, and not because a text only talks about it', () => {
  const recording = { events: [] };
  const signed = (...recorders: unknown[]) => ({ question: 'ok', recording: { events: [], snapshot: { recorders } } });
  expect(isHidden(signed({ id: 'other' }, { id: 'agentfootprint.redaction' }), [])).toBe(true);
  expect(isHidden(signed(null, 'agentfootprint.redaction', { id: 'other' }), [])).toBe(false);
  const look = { tool: 'look', end: 'worked', reply: 0 } as const;
  expect(isHidden({ question: '[REDACTED]', recording }, [])).toBe(true);
  expect(isHidden({ question: 'q', recording }, [look, { ...look, tool: '[REDACTED]' }])).toBe(true);
  expect(isHidden({ question: 'What does [REDACTED] mean?', recording }, [look])).toBe(false);
});
