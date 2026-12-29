import { describe, expect, it } from 'vitest';

import { stepsOf, type RecordedEvent } from './index.js';

const event = (type: string, payload: object, runtimeStageId?: string): RecordedEvent => ({ type: `agentfootprint.stream.${type}`, payload, ...(runtimeStageId !== undefined && { meta: { runtimeStageId } }) });
const usage = { input: 4, output: 52, cacheRead: 0, cacheWrite: 592 };
const asked = (id: string, end: object = { usage, durationMs: 505 }): RecordedEvent[] => [event('llm_start', { model: 'm' }, id), event('llm_end', end, id)];
const [only] = [(end: object) => stepsOf(asked('a', end))[0]];

describe('the steps of a run', () => {
  it('are the calls of the model and of the tools in order, with what the recorder counted', () => {
    const tool = [event('tool_start', { toolCallId: '1', toolName: 'find', args: { name: 'Dunsel' } }), event('tool_end', { toolCallId: '1', durationMs: 3 })];
    expect(stepsOf([...asked('a'), ...tool, ...asked('b', { usage: { input: 2, output: 7 }, durationMs: 9 })])).toEqual([
      { kind: 'model', model: 'm', tokens: { ...usage, thinking: 0 }, milliseconds: 505 },
      { kind: 'tool', tool: 'find', input: { name: 'Dunsel' }, end: 'worked', milliseconds: 3 },
      { kind: 'model', model: 'm', tokens: { input: 2, output: 7, cacheRead: 0, cacheWrite: 0, thinking: 0 }, milliseconds: 9 },
    ]);
  });

  it.each([
    ['no counts', {}],
    ['0 of everything, which some providers send when they do not know', { usage: { input: 0, output: 0 } }],
    ['nothing written', { usage: { input: 5, output: 0 } }],
    ['nothing read', { usage: { input: 0, output: 5 } }],
    ['a count that is no number', { usage: { input: '5', output: 5 } }],
    ['a count below 0', { usage: { input: 5, output: 5, cacheRead: -1 } }],
    ['a hidden count', { usage: '[REDACTED]' }],
  ])('has no tokens with %s', (_, end) => expect(only(end)).toEqual({ kind: 'model', model: 'm' }));

  it('counts input that came only out of the cache', () => expect(only({ usage: { input: 0, output: 1, cacheRead: 9 } })).toMatchObject({ tokens: { input: 0, cacheRead: 9 } }));

  it('knows nothing about a call that never ended, and does not give it the counts of the next one', () => {
    expect(stepsOf([event('llm_start', { model: 'm' }, 'a'), ...asked('b')])).toMatchObject([{ kind: 'model', model: 'm' }, { milliseconds: 505 }]);
    expect(stepsOf([event('llm_start', { model: 'm' }, 'a'), ...asked('b')])[0]).toEqual({ kind: 'model', model: 'm' });
  });

  it('gives two calls that overlap their own counts', () => {
    const [first, second] = [asked('a', { durationMs: 1 }), asked('b', { durationMs: 2 })];
    expect(stepsOf([first[0]!, second[0]!, second[1]!, first[1]!]).map(({ milliseconds }) => milliseconds)).toEqual([1, 2]);
  });

  it('says how a tool ended, and how long it took also when it failed', () => {
    const start = event('tool_start', { toolCallId: '1', toolName: 'find' });
    expect(stepsOf([start])).toEqual([{ kind: 'tool', tool: 'find', end: 'no result' }]);
    expect(stepsOf([start, event('tool_end', { toolCallId: '1', error: true, durationMs: 8 })])).toEqual([{ kind: 'tool', tool: 'find', end: 'failed', milliseconds: 8 }]);
  });
});
