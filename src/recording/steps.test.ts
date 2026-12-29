import { describe, expect, it } from 'vitest';

import { stepsOf, toolCalls, type RecordedEvent } from './index.js';

const event = (type: string, payload: object, runtimeStageId?: string): RecordedEvent => ({ type: `agentfootprint.stream.${type}`, payload, ...(runtimeStageId !== undefined && { meta: { runtimeStageId } }) });
const usage = { input: 4, output: 52, cacheRead: 0, cacheWrite: 592 };
const asked = (id: string, end: object = { usage, durationMs: 505 }): RecordedEvent[] => [event('llm_start', { model: 'm', provider: 'anthropic' }, id), event('llm_end', end, id)];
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

  it('counts thinking beside the output, unless the provider says that these are its final counts', () => {
    const told = { input: 5, output: 9, thinking: 4 };
    expect([only({ usage: told }), only({ usage: { ...told, final: true } }), only({ usage: { ...told, final: false } })]).toMatchObject([{ tokens: { output: 9, thinking: 4 } }, { tokens: { output: 9, thinking: 0 } }, { tokens: { thinking: 4 } }]);
  });
  it('takes what went through the cache out of the input when the provider says that it is in there', () => {
    const told = { input: 100, output: 1, cacheRead: 60, cacheWrite: 30 };
    expect([only({ usage: { ...told, inputBasis: 'total' } }), only({ usage: { ...told, inputBasis: 'fresh' } }), only({ usage: told })]).toMatchObject([{ tokens: { input: 10 } }, { tokens: { input: 100 } }, { tokens: { input: 100 } }]);
  });
  it('believes a provider that says how it counts more than its name', () => {
    const from = (inputBasis?: string) => stepsOf([event('llm_start', { model: 'm', provider: 'gemini' }, 'a'), event('llm_end', { usage: { input: 1000, output: 1, cacheRead: 900, inputBasis } }, 'a')])[0];
    expect([from(), from('total'), from('fresh')]).toMatchObject([{ tokens: { input: 100 } }, { tokens: { input: 100 } }, { tokens: { input: 1000 } }]);
  });
  it('counts input that came only out of the cache', () => expect(only({ usage: { input: 0, output: 1, cacheRead: 9 } })).toMatchObject({ tokens: { input: 0, cacheRead: 9 } }));

  it('knows nothing about a call that never ended, and does not give it the counts of the next one', () => {
    expect(stepsOf([event('llm_start', { model: 'm' }, 'a'), ...asked('b')])).toMatchObject([{ kind: 'model', model: 'm' }, { milliseconds: 505 }]);
    expect(stepsOf([event('llm_start', { model: 'm' }, 'a'), ...asked('b')])[0]).toEqual({ kind: 'model', model: 'm' });
  });

  it('gives two calls that overlap their own counts', () => {
    const [first, second] = [asked('a', { durationMs: 1 }), asked('b', { durationMs: 2 })];
    expect(stepsOf([first[0]!, second[0]!, second[1]!, first[1]!]).map(({ milliseconds }) => milliseconds)).toEqual([1, 2]);
  });

  it('takes calls that AgentFootprint makes for itself from the events that mention them', () => {
    const memory = (scoreEvidence: object): RecordedEvent => ({ type: 'agentfootprint.memory.strategy_applied', payload: { scoreEvidence } });
    const routed = (payload: object): RecordedEvent => ({ type: 'agentfootprint.skill.turn_routed', payload });
    expect(stepsOf([memory({ summarizerCalled: true, model: 's', usage: { input: 5, output: 1 } }), memory({ summarizerCalled: true, failed: true }), memory({ summarizerCalled: false, model: 's' }), routed({ by: 'menu', decider: { provider: 'p', model: 'd' } }), routed({ by: 'entry', scorer: 'keyword' }), routed({ by: 'intent', scorer: 'llm-classifier' })])).toEqual([
      { kind: 'model', model: 's', helps: 'memory', tokens: { input: 5, output: 1, cacheRead: 0, cacheWrite: 0, thinking: 0 } },
      { kind: 'model', helps: 'memory' },
      { kind: 'model', model: 'd', helps: 'skill' },
      { kind: 'model', helps: 'skill' },
    ]);
  });

  it('lets a helping call not come between two tools that were asked for together', () => {
    const tool = (id: string) => event('tool_start', { toolCallId: id, toolName: 'find' });
    const between: RecordedEvent = { type: 'agentfootprint.skill.turn_routed', payload: { decider: {} } };
    expect(toolCalls([...asked('a'), tool('1'), between, tool('2')]).map(({ reply }) => reply)).toEqual([0, 0]);
  });

  it('counts a second try only while the call is open, and does not trust counts of a function of yours', () => {
    const [retried, fell, own] = [{ type: 'agentfootprint.error.retried', payload: {}, meta: { runtimeStageId: 'a' } }, { type: 'agentfootprint.fallback.triggered', payload: { kind: 'tool' }, meta: { runtimeStageId: 'a' } }, { type: 'agentfootprint.reliability.recovered', payload: { recoveredVia: 'fallback' }, meta: { runtimeStageId: 'a' } }];
    const [first, end] = asked('a');
    expect(stepsOf([first!, end!, retried])).toHaveLength(1);
    expect(stepsOf([first!, fell, end!])).toMatchObject([{ model: 'm', tokens: { input: 4 } }]);
    expect(stepsOf([first!, own, end!])).toEqual([{ kind: 'model', model: 'm' }]);
  });

  it('does not count a try that a circuit breaker held back', () => {
    const held = (action: string): RecordedEvent => ({ type: 'agentfootprint.reliability.retried', payload: { action, errorKind: 'circuit-open' }, meta: { runtimeStageId: 'a' } });
    const [first, end] = asked('a');
    // Another one answered, and nobody knows which. So nobody knows either how it counts what went through its cache.
    expect(stepsOf([first!, held('retry-other'), end!])).toEqual([{ kind: 'model', isUnclear: true, milliseconds: 505 }]);
    expect(stepsOf([first!, held('retry'), end!])).toEqual([{ kind: 'model', model: 'm', tokens: { ...usage, thinking: 0 }, milliseconds: 505 }]);
  });

  it('counts what came out of Google’s cache once, and that of others beside the input', () => {
    const from = (provider: string) => stepsOf([event('llm_start', { model: 'm', provider }, 'a'), event('llm_end', { usage: { input: 1000, output: 1, cacheRead: 900 } }, 'a')])[0];
    expect(['gemini', 'gemini+retry', 'gemini|anthropic', 'anthropic', 'anthropic|gemini'].map((name) => { const step = from(name); return step?.kind === 'model' && step.tokens?.input; })).toEqual([100, 100, 100, 1000, 1000]);
    const fell: RecordedEvent = { type: 'agentfootprint.fallback.triggered', payload: { kind: 'provider', fallback: 'gemini' }, meta: { runtimeStageId: 'a' } };
    expect(stepsOf([event('llm_start', { model: 'm', provider: 'x|gemini' }, 'a'), fell, event('llm_end', { usage: { input: 1000, output: 1, cacheRead: 900 } }, 'a')])[1]).toMatchObject({ tokens: { input: 100 } });
  });

  it('does not know the tokens when something went through a cache and nobody can tell how that was counted', () => {
    const from = (provider: string | undefined, model: string | undefined, more: object = { cacheRead: 900 }) => (stepsOf([event('llm_start', { model, provider }, 'a'), event('llm_end', { usage: { input: 1000, output: 1, ...more } }, 'a')])[0] as { tokens?: { input: number } }).tokens?.input;
    // A connection of your own can count either way, whatever its model is called.
    expect([from('measured', 'gemini-x'), from('main|other', 'gemini-x', { cacheWrite: 900 }), from('my-openai', 'gpt-x'), from('openrouter', 'claude-x'), from('my-anthropic', 'claude-x'), from('anthropic-proxy', 'claude-x'), from('gemini-proxy', 'gemini-x'), from(undefined, 'claude-x')]).toEqual(Array.from({ length: 8 }, () => undefined));
    expect(stepsOf([event('llm_start', { model: 'm', provider: 'my-openai' }, 'a'), event('llm_end', { usage: { input: 1000, output: 1, cacheRead: 900 } }, 'a')])).toEqual([{ kind: 'model', model: 'm', isUnclear: true }]);
    expect([from('measured', 'gemini-x', {}), from('measured', undefined, {})]).toEqual([1000, 1000]);
    expect([from('measured', 'gemini-x', { cacheRead: 900, inputBasis: 'total' }), from('measured', 'gemini-x', { cacheRead: 900, inputBasis: 'fresh' })]).toEqual([100, 1000]);
    expect([from('browser-bedrock', undefined), from('anthropic', undefined), from('browser-anthropic+retry', undefined), from('bedrock|gemini', undefined)]).toEqual([1000, 1000, 1000, 1000]);
  });

  it('says how a tool ended, and how long it took also when it failed', () => {
    const start = event('tool_start', { toolCallId: '1', toolName: 'find' });
    expect(stepsOf([start])).toEqual([{ kind: 'tool', tool: 'find', end: 'no result' }]);
    expect(stepsOf([start, event('tool_end', { toolCallId: '1', error: true, durationMs: 8 })])).toEqual([{ kind: 'tool', tool: 'find', end: 'failed', milliseconds: 8 }]);
  });
});
