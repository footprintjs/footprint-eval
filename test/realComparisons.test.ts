/** Changes that once fooled the comparison, on runs AgentFootprint really recorded. */
import { Agent, defineTool } from 'agentfootprint';
import { mock } from 'agentfootprint/providers';
import { describe, expect, it } from 'vitest';

import { saved } from '../examples/saved.js';
import { changesText, compareVersions } from '../src/index.js';
import { agentOf, inputSchema, record, type Execute, type Scene } from './support/agents.js';

describe('a real change is found, or it is said where it may hide', () => {
  let tick = 0;
  const clock: Execute = () => ({ at: `reading ${String(++tick)}` });
  const timed = (heat: number): Execute => () => ({ heat, readAt: `reading ${String(++tick)}` });
  const words = (heat = 41250): string => `Take ${String(++tick)}: ${String(heat)}`;
  const compare = async (old: () => Scene, now: Scene) => {
    const input = { cases: [{ id: 'heat', question: 'How hot?', expect: { says: ['41250'] } }], before: [await record(old()), await record(old()), await record(old())], after: [await record(now)] };
    const changes = await compareVersions(input);
    return { difference: changes.cases[0]!.difference, change: changes.cases[0]!.change, text: changesText(changes) };
  };

  it('a new prompt, behind a tool and a wording that always change', async () => {
    const { difference } = await compare(() => ({ tools: { look: timed(41250) }, answer: words() }), { tools: { look: timed(41250) }, answer: words(38115), system: 'Always say 38115.' });
    expect(difference).toMatchObject({ found: 'yes', event: 'context.injected (system-prompt)', after: '"Always say 38115."' });
  });
  it('one tool, next to another that always changes', async () => {
    const tools = (look: string) => ({ clock, look: () => look });
    const { difference } = await compare(() => ({ tools: tools('hot'), answer: words() }), { tools: tools('cold'), answer: words(38115) });
    expect(difference).toMatchObject({ found: 'yes', event: 'stream.tool_end (look)', before: '"hot"', after: '"cold"' });
  });
  it('a tool that returns its data and a time as one JSON text', async () => {
    const text = (heat: number): Execute => () => JSON.stringify({ heat, readAt: `reading ${String(++tick)}` });
    const { difference } = await compare(() => ({ tools: { look: text(41250) }, answer: 'It is 41250' }), { tools: { look: text(38115) }, answer: 'It is 38115' });
    expect(difference).toMatchObject({ found: 'yes', event: 'stream.tool_end (look)', field: 'result.heat', before: '41250', after: '38115' });
  });
  it('a tool that returns them as a sentence: the answer is not blamed, and the tool is named', async () => {
    const sentence = (heat: number): Execute => () => `Heat ${String(heat)}, reading ${String(++tick)}`;
    const { text } = await compare(() => ({ tools: { look: sentence(41250) }, answer: 'It is 41250' }), { tools: { look: sentence(38115) }, answer: 'It is 38115' });
    expect(text).toMatch(/That is the answer or follows from it, not where the change started\. Before it, look at what differs between the old runs too: .*stream\.tool_end \(look\) result/);
  });
  it('a model that answers wrongly by itself: no place is blamed, and "no difference" is not claimed', async () => {
    const { change, difference, text } = await compare(() => ({ tools: { look: () => 41250 }, answer: words() }), { tools: { look: () => 41250 }, answer: words(38115) });
    expect({ change, found: difference.found }).toEqual({ change: 'broke', found: 'no' });
    expect(text).toMatch(/^broke +heat \(3 of 3 right before, 0 of 1 now, may be chance\): it differs only where the old runs differ too, so look there: .*agent\.turn_end finalContent/m);
    expect(text).not.toContain('nothing new');
  });
});

describe('a model that thinks before some steps only', () => {
  let thoughts = 0;
  /** Two tools, one after the other. The hidden fault is in the second one. The provider is written out, because `mock` 22.3.0 drops the thinking of a reply. */
  const asked = (thinks: readonly boolean[], heat: number) => {
    const uses = (name: string) => ({ content: '', toolCalls: [{ id: `call-${name}`, name, args: {} }], stopReason: 'tool_use' });
    const replies = [uses('find'), uses('look'), { content: `It is ${String(heat)}`, toolCalls: [], stopReason: 'stop' }];
    let at = 0;
    const complete = () => {
      const i = at++;
      return Promise.resolve({ ...replies[i], usage: { input: 1, output: 1 }, ...(thinks[i] && { rawThinking: { kind: 'anthropic', blocks: [{ type: 'thinking', thinking: `hm ${String(++thoughts)}` }] } }) });
    };
    const tool = (name: string, result: unknown) => defineTool({ name, description: 'd', inputSchema, execute: () => result } as never);
    const provider = { name: 'scripted', thinkingHandler: mock().thinkingHandler, complete };
    return saved(Agent.create({ provider: provider as never, model: 's' }).tool(tool('find', { id: 'East' })).tool(tool('look', { heat })).build(), 'How hot?');
  };
  const cases = [{ id: 'heat', question: 'How hot?', expect: { says: ['41250'] } }];
  const [yes, skipsFirst, never] = [[true, true, true], [false, true, true], [false, false, false]];

  it.each([
    ['old runs that differ in it', [yes, skipsFirst, yes, never, yes], yes],
    ['old runs that all think, and new ones that skip it once', [yes, yes, yes, yes, yes], skipsFirst],
    ['old runs that never think, and new ones that do', [never, never, never, never, never], yes],
  ])('the tool is named with %s', async (_, old, now) => {
    const before = await Promise.all(old.map((thinks) => asked(thinks, 41250)));
    const broken = changesText(await compareVersions({ cases, before, after: await Promise.all(old.map(() => asked(now, 38115))) }));
    expect(broken).toMatch(/^broke +heat \(5 of 5 right before, 0 of 5 now\): first difference at step \d+ of \d+, stream\.tool_end \(look\) result\.heat: 41250 -> 38115$/m);
    const same = changesText(await compareVersions({ cases, before, after: await Promise.all(old.map(() => asked(now, 41250))) }));
    expect(same).toMatch(/^still right heat \(5 of 5 right before, 5 of 5 now\): nothing new in the compared steps$/m);
  });
  it('really thinks in these runs', async () => {
    expect(JSON.stringify(await asked(yes, 1))).toMatch(/stream\.thinking_end.*thinkingBlocks/);
    expect(JSON.stringify(await asked(never, 1))).not.toContain('thinking_end');
  });
});

describe('a version that already failed now and then', () => {
  const scene = (heat: number): Scene => ({ tools: { look: () => ({ heat }) }, answer: `It is ${String(heat)}` });
  const runs = (right: number, wrong: number) => Promise.all([...Array<number>(right).fill(41250), ...Array<number>(wrong).fill(38115)].map((heat) => record(scene(heat))));
  const cases = [{ id: 'heat', question: 'How hot?', expect: { says: ['41250'] } }];

  it('and now always fails: the tool is named', async () => {
    const text = changesText(await compareVersions({ cases, before: await runs(4, 1), after: await runs(0, 5) }));
    expect(text).toMatch(/^broke +heat \(4 of 5 right before, 0 of 5 now\): first difference at step \d+ of \d+, stream\.tool_end \(look\) result\.heat: 41250 -> 38115$/m);
  });
  it('breaks, even when one more old recording was cut off', async () => {
    const before = [...(await runs(5, 0)), await saved(agentOf(scene(41250)), 'How hot?', false)];
    const text = changesText(await compareVersions({ cases, before, after: await runs(0, 5) }));
    expect(text).toMatch(/^broke +heat \(5 of 5 right before and 1 not tested, 0 of 5 now\): /m);
  });
  it('never claims that nothing differs when a setting may have changed', async () => {
    const before = await runs(5, 0);
    const after = await Promise.all(Array.from({ length: 5 }, () => record({ ...scene(41250), answer: 'It is 5', options: { maxTokens: 7 } })));
    expect(changesText(await compareVersions({ cases, before, after }))).toContain('That is the answer or follows from it. Nothing before it differs in the compared steps');
  });
});

it('does not take the check of an answer for the cause of it', async () => {
  const cases = ['heat', 'rain'].map((id) => ({ id, question: `${id}?`, expect: { says: ['41250'] } }));
  const checked = (question: string, heat: number) => {
    const look = defineTool({ name: 'look', description: 'd', inputSchema, execute: () => ({ heat: 41250 }) } as never);
    const replies = [{ content: '', toolCalls: [{ id: 'c', name: 'look', args: {} }] }, { content: `${question} ${String(heat)}` }];
    return saved(Agent.create({ provider: mock({ thinkingMs: 0, chunkDelayMs: 0, replies: replies as never }), model: 's' }).tool(look).namesAndNumbersFromEvidence().build(), question);
  };
  const version = (...heats: number[]) => Promise.all(cases.map(({ question }, i) => checked(question, heats[i]!)));
  const changes = await compareVersions({ cases, before: [...(await version(41250, 41250)), ...(await version(41250, 41250))], after: await version(99999, 88888) });
  expect(changes.cases).toMatchObject([{ change: 'broke', difference: { event: 'agent.evidence_checked', afterTheModel: true } }, { change: 'broke' }]);
  expect(changes.sharedPlaces).toEqual([]);
});

describe('what broken cases share', () => {
  const cases = ['heat', 'rain'].map((id) => ({ id, question: `${id}?`, expect: { says: ['41250'] } }));
  const version = async (tool: (id: string) => string, value: string) =>
    Promise.all(cases.map(({ id, question }) => record({ tools: { [tool(id)]: () => value }, answer: `${id} is ${value}` }, question)));
  const shared = async (tool: (id: string) => string) =>
    compareVersions({ cases, before: [...(await version(tool, '41250')), ...(await version(tool, '41250'))], after: await version(tool, '38115') });

  it('is the same tool', async () => {
    const changes = await shared(() => 'look');
    expect(changes.sharedPlaces).toEqual([{ what: 'stream.tool_end (look) result', seenIn: ['heat', 'rain'] }]);
    expect(changesText(changes)).toContain('2 broken cases start at the same place, stream.tool_end (look) result: heat, rain');
  });
  it('is not two tools that happen to return the same kind of thing', async () => {
    expect(changesText(await shared((id) => id))).not.toContain('same place');
  });
});
