import { describe, expect, it } from 'vitest';

import { finalText } from './answer.js';
import { toolsThatWorked } from './tools.js';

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
