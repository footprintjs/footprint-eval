/** A model decides anew before each call whether to think. That is not a change of the agent, wherever AgentFootprint writes it down. */
import { defineInstruction } from 'agentfootprint/context';
import { describe, expect, it } from 'vitest';

import { changesText, compareVersions } from '../src/index.js';
import { thinker, type Connection } from './support/thinkers.js';

const cases = [{ id: 'heat', question: 'How hot?', expect: { says: ['41250'] } }];
const always = [true, true, true, true];
const never = [false, false, false, false];
const later = [false, true, true, true];
const compare = async (before: Promise<unknown>[], after: Promise<unknown>[]) => compareVersions({ cases, before: await Promise.all(before), after: await Promise.all(after) });

/** From the given call on, one more instruction stands in the prompt. */
const from = (call: number) => defineInstruction({ id: 'late', prompt: 'Be short.', activeWhen: ({ iteration }) => iteration >= call });
const heat = { description: 'an object with the heat', parse: (value: unknown) => { if (typeof value !== 'object') throw new Error('no object'); return value; } };

/** The connection, and what a thought leaves behind in its recordings. */
const connections: readonly [string, Connection, readonly string[]][] = [
  ['Claude', { model: 'claude-opus-5-5' }, ['stream.thinking_end', '"thinkingBlocks":[{', '"priorThinking":["']],
  ['Gemini', { model: 'gemini-3-pro', gemini: true }, ['"thoughtSignature"']],
  ['Claude with prices', { model: 'claude-opus-5-5', options: { pricingTable: { name: 'p', pricePerToken: () => 0.001 } } }, ['"tokensOutput":50']],
  ['a model AgentFootprint does not know, and a prompt that changes on the way', { model: 'claude-next', more: (agent) => agent.instruction(from(2)) }, ['"contextChange"']],
  ['Claude, when AgentFootprint drops an old thought', { model: 'claude-opus-5-5', does: ['oops', 'find', 'look', '{"heat":"HEAT"}'], more: (agent) => agent.instruction(from(2)).outputSchema(heat, { retries: 1 }) }, ['agent.thinking_omitted']],
];

describe.each(connections)('a thought is no change with %s', (_, connection, traces) => {
  it.each([
    ['the old runs differ in it', [always, later, never], always],
    ['only the new run skips one', [always, always, always], later],
    ['only the new run thinks', [never, never, never], always],
  ])('when %s: the faulty tool is named, and nothing without a fault', async (__, old, now) => {
    const runs = () => old.map((thinks) => thinker(connection, thinks, 41250));
    expect((await compare(runs(), [thinker(connection, now, 7)])).cases[0]).toMatchObject({ change: 'broke', difference: { found: 'yes', event: 'stream.tool_end (look)', field: 'result.heat', before: '41250', after: '7' } });
    expect((await compare(runs(), [thinker(connection, now, 41250)])).cases[0]).toMatchObject({ change: 'still right', difference: { found: 'no' } });
  });
  it('and these runs really hold one', async () => {
    const [with_, without] = (await Promise.all([always, never].map((thinks) => thinker(connection, thinks, 1)))).map((run) => JSON.stringify(run));
    for (const trace of traces) expect([with_!.includes(trace), without!.includes(trace)]).toEqual([true, false]);
  });
});

describe('what stands next to a thought still counts', () => {
  it('the real name of the model, when the agent only says "anthropic"', async () => {
    const run = (defaultModel: string, says: number) => thinker({ model: 'anthropic', connect: { defaultModel }, does: ['find', 'look', `It is ${String(says)}`] }, never, 41250);
    const old = () => [1, 2, 3].map(() => run('claude-sonnet-4-5', 41250));
    const named = 'history[1].replay.binding.model: "claude-sonnet-4-5" -> "claude-haiku-4-5"';
    expect(changesText(await compare(old(), [run('claude-haiku-4-5', 7)]))).toContain(named);
    expect(changesText(await compare(old(), [run('claude-haiku-4-5', 41250)]))).toContain(named);
  });
  it('a call that is refused, because the prompt changed under a thought', async () => {
    const refusing: Connection = { model: 'claude-opus-5-5', more: (agent) => agent.instruction(from(2)) };
    const text = changesText(await compare([never, never, never].map((thinks) => thinker(refusing, thinks, 41250)), [thinker(refusing, always, 41250)]));
    expect(text).toMatch(/^broke .*error\.fatal/m);
  });
});
