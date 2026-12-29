import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { LLMProvider, LLMRequest } from 'agentfootprint/providers';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { RecordedEvent } from '../recording/index.js';
import { ask, type Look } from '../strategy/index.js';
import { fromTools } from './fromTools.js';
import { aiJudge, backed, tone } from './index.js';

let folder: string;
beforeEach(() => { folder = mkdtempSync(join(tmpdir(), 'backed-')); });
afterEach(() => rmSync(folder, { recursive: true, force: true }));

/** The events of one call of a tool. */
const call = (id: string, args: unknown, end: object): readonly RecordedEvent[] => [
  { type: 'agentfootprint.stream.tool_start', payload: { toolCallId: id, toolName: 'read_site', args } },
  { type: 'agentfootprint.stream.tool_end', payload: { toolCallId: id, ...end } },
];
const east = call('1', { site: 'East' }, { result: { heat: 38115 } });
const nothing = 'nothing was found that the agent got from a tool that worked, so there is nothing that could back the answer';

describe('what the tools returned', () => {
  it('is every result, as the model of the agent got it, and what it had asked for', () =>
    expect(fromTools([...east, ...call('2', { site: 'West' }, { result: { truncated: true, head: '{"he' } })])).toEqual({ returned: [
      { tool: 'read_site', input: { site: 'East' }, returned: { heat: 38115 } },
      { tool: 'read_site', input: { site: 'West' }, returned: { truncated: true, head: '{"he' } },
    ] }));
  it('has nothing from a tool that failed', () => {
    const failed = call('2', { site: 'West' }, { result: 'It is 99999, but the read broke off', error: true });
    expect(JSON.stringify(fromTools([...east, ...failed]))).not.toContain('99999');
    expect(fromTools(failed)).toEqual({ whyNot: nothing });
  });
  it.each([[undefined], [null], ['']])('is nothing when the tool gave back %j', (result) => expect(fromTools(call('1', {}, { result }))).toEqual({ whyNot: nothing }));
  it.each([[0], [false], [[]], [{ rows: [] }]])('is something when the tool gave back %j', (result) => expect(fromTools(call('1', {}, { result }))).toEqual({ returned: [{ tool: 'read_site', input: {}, returned: result }] }));
  it('cannot be compared with when a part of it is hidden, because the agent saw more than the judge would', () => {
    expect(fromTools(call('1', { site: '[REDACTED]' }, { result: 5 }))).toEqual({ whyNot: 'the recording hides a part of what the tools returned or were asked for' });
    for (const result of [{ heat: '[REDACTED]' }, { '[REDACTED]': 5 }]) expect(fromTools([...east, ...call('2', {}, { result })])).toEqual({ whyNot: 'the recording hides a part of what the tools returned or were asked for' });
  });
  it('is what the agent read, and never what a rule kept from it', () => {
    expect(fromTools(call('1', {}, { result: { owner: 'a secret' }, modelResult: 'not for you' }))).toEqual({ returned: [{ tool: 'read_site', input: {}, returned: 'not for you' }] });
    expect(fromTools(call('1', {}, { result: { owner: 'a secret' }, modelResult: null }))).toEqual({ whyNot: nothing });
  });
  it.each([[undefined, null], [null, null], ['', '']])('says beside another result that a tool gave back %j', (result, shown) =>
    expect(fromTools([...east, ...call('2', {}, { result })]).returned).toEqual([{ tool: 'read_site', input: { site: 'East' }, returned: { heat: 38115 } }, { tool: 'read_site', input: {}, returned: shown }]));
  it('has no part that a rule added, because the agent never saw it', () =>
    expect(fromTools(call('1', { site: 'East' }, { result: 5, changedArgKeys: ['tenant'] }))).toEqual({ returned: [{ tool: 'read_site', input: { site: 'East' }, returned: 5 }] }));
  it('cannot be compared with when nobody knows what a tool really ran with', () => {
    const whyNot = 'footprint-eval does not know with which input read_site ran';
    expect(fromTools([...east, ...call('2', { site: 'West' }, { result: 5, changedArgKeys: ['page', 'site'] })])).toEqual({ whyNot });
    expect(fromTools(call('1', undefined, { result: 5 }))).toEqual({ whyNot });
    expect(fromTools(call('1', 'East', { result: 5, changedArgKeys: ['site'] }))).toEqual({ whyNot });
  });
  it('cannot be compared with when AgentFootprint filled in a part and told the agent so', () => {
    const rule = (id: string, argument: string): RecordedEvent => ({ type: 'agentfootprint.findings.argument', payload: { toolCallId: id, argument, rule: 'assume' } });
    const filled = call('1', { site: 'East' }, { result: 5, changedArgKeys: ['window'] });
    const [whyNot, returned] = ['footprint-eval does not know with which input read_site ran', [{ tool: 'read_site', input: { site: 'East' }, returned: 5 }]];
    expect(fromTools([rule('1', 'page'), rule('1', 'window'), ...filled])).toEqual({ whyNot });
    expect(fromTools([rule('1', 'window'), rule('1', 'page'), ...filled])).toEqual({ whyNot });
    // The rule is about another part, about another call, or about an earlier call with the same id, which failed.
    for (const before of [[rule('1', 'page')], [rule('2', 'window')], [rule('1', 'window'), ...call('1', {}, { result: 5, error: true })]]) expect(fromTools([...before, ...filled])).toEqual({ returned });
    // The agent had named the part itself, so nothing was filled in.
    expect(fromTools([rule('1', 'window'), ...call('1', { site: 'East', window: '5h' }, { result: 5 })])).toEqual({ returned: [{ tool: 'read_site', input: { site: 'East', window: '5h' }, returned: 5 }] });
  });
});

describe('a column that is shown the tools', () => {
  const look = (events: readonly RecordedEvent[], more: Partial<Look> = {}): Look => ({ caseId: 'c', runId: 'r', question: 'How hot is East?', answer: 'It is at 38115.', expect: { says: ['a known answer'] }, recording: { events }, ...more });
  function judging() {
    const sent: LLMRequest[] = [];
    const provider: LLMProvider = { name: 'pretended', complete: async (request) => { sent.push(request); return { content: '{"why":"it stands there","verdict":"good"}', toolCalls: [], usage: { input: 5, output: 5 }, stopReason: 'stop' }; } };
    return { sent, judge: aiJudge({ provider, model: 'm-1', price: { input: 1, output: 10 }, limit: 1, savedIn: folder, maxTokens: 1_000 }) };
  }

  it('gets the question, the answer and exactly that, and not what the case expects', async () => {
    const { sent, judge } = judging();
    expect(await judge(backed).judge(look(east))).toEqual({ verdict: 'good', why: 'it stands there' });
    expect(sent.map(({ messages }) => JSON.parse(messages[0]!.content) as unknown)).toEqual([{ question: 'How hot is East?', answer: 'It is at 38115.', tools: [{ tool: 'read_site', input: { site: 'East' }, returned: { heat: 38115 } }] }]);
  });
  it('cannot tell when no tool returned anything, says why, and sends nothing', async () => {
    const { sent, judge } = judging();
    const cell = await ask(judge(backed), look([]));
    expect(cell).toMatchObject({ verdict: 'cannot tell', why: nothing });
    expect(cell.steps!.join('\n')).toContain(nothing);
    expect(cell.steps!.join('\n')).not.toContain('the case does not say');
    expect(sent).toEqual([]);
  });
  it('is asked again when a tool returned something else, and not when nothing changed', async () => {
    const { sent, judge } = judging();
    for (const events of [east, east, call('1', { site: 'East' }, { result: { heat: 5 } })]) await judge(backed).judge(look(events));
    expect(sent).toHaveLength(2);
  });
  it('is the only one that is shown them', async () => {
    const { sent, judge } = judging();
    await judge(tone).judge(look(east));
    expect(JSON.stringify(sent)).not.toContain('read_site');
  });
  it('needs a yes or a no for it', () => expect(() => judging().judge({ ...backed, seesTools: 'yes' as never })).toThrow('seesTools is true or false'));
});
