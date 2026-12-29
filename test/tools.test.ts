/** What a tool was asked for, and whether the answer is backed by what it returned, on runs AgentFootprint really recorded. */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { Agent, defineTool } from 'agentfootprint';
import { mock, type LLMProvider } from 'agentfootprint/providers';
import { afterAll, describe, expect, it } from 'vitest';

import { saved } from '../examples/saved.js';
import { aiJudge, backed } from '../src/aiJudge/index.js';
import { evaluate, evaluationText, mayRelease, type Case } from '../src/index.js';

const question = 'How hot is East?';
const cases: readonly Case[] = [{ id: 'east', question, expect: { says: ['38115'], uses: [{ tool: 'read_site', input: { site: 'East' } }] } }];

/** One run. The tool always finds the same, whatever it is asked for, as a careless tool would. */
async function run(asked: readonly object[], { redact, isBroken = false }: { redact?: object; isBroken?: boolean } = {}): Promise<unknown> {
  const readSite = defineTool({ name: 'read_site', description: 'Read one site', inputSchema: { type: 'object', properties: { site: { type: 'string' }, page: { type: 'number' } } }, execute: () => { if (isBroken) throw new Error('no power, last seen 38115'); return { heat: 38115 }; } });
  const calls = asked.map((args, at) => ({ toolCalls: [{ id: `call-${String(at)}`, name: 'read_site', args }] }));
  const answer = { content: 'East is at 38115.' };
  const provider = mock({ thinkingMs: 0, chunkDelayMs: 0, replies: [...calls, answer, answer] } as never);
  return saved(Agent.create({ provider, model: 'scripted', ...(redact && { redact }) } as never).system('Answer from the tools.').tool(readSite).build(), question);
}
const judged = async (one: unknown) => evaluate({ cases, runs: [one] });

describe('the right words after the wrong input', () => {
  it('are not right, and the report names both inputs', async () => {
    const found = await judged(await run([{ site: 'North' }]));
    expect(found.cases[0]).toMatchObject({ result: 'not tested', runs: [{ because: 'other-input' }] });
    expect(evaluationText(found)).toContain('read_site ran with {"site":"North"}, and not with {"site":"East"}');
    expect((await mayRelease(found)).isOk).toBe(false);
  });
  it('are right as soon as one call fits, and the agent may ask for more than the case names', async () =>
    expect((await judged(await run([{ site: 'North' }, { site: 'East', page: 2 }]))).cases[0]!.result).toBe('right'));
  it('are never called the wrong input when the input is hidden', async () => {
    const hidden = evaluationText(await judged(await run([{ site: 'East' }], { redact: { keys: ['site'] } })));
    expect(hidden).toContain('not tested');
    expect(hidden).not.toContain('and not with');
    // The same when only the input was hidden, and the question was not.
    const masked = JSON.parse(JSON.stringify(await run([{ site: 'East' }])).replaceAll('"args":{"site":"East"}', '"args":{"[REDACTED]":"[REDACTED]"}')) as unknown;
    expect((await judged(masked)).cases[0]!.runs[0]).toMatchObject({ because: 'input-not-known', why: 'the recording hides with which input read_site ran' });
  });
  it('are not saved by a call that failed', async () => expect((await judged(await run([{ site: 'East' }], { isBroken: true }))).cases[0]!.runs[0]!.because).toBe('tool-not-used'));
});

describe('the column "backed"', () => {
  const folder = mkdtempSync(join(tmpdir(), 'tools-'));
  afterAll(() => rmSync(folder, { recursive: true, force: true }));
  const sent: string[] = [];
  /** Says good when every number of the answer stands in what the tools returned. */
  const provider: LLMProvider = { name: 'pretended', complete: async ({ messages }) => {
    sent.push(messages[0]!.content);
    const { answer, tools } = JSON.parse(messages[0]!.content) as { answer: string; tools: unknown };
    const isBacked = (answer.match(/\d+/g) ?? []).every((one) => JSON.stringify(tools).includes(one));
    return { content: JSON.stringify({ why: 'looked at the numbers', verdict: isBacked ? 'good' : 'bad' }), toolCalls: [], usage: { input: 5, output: 5 }, stopReason: 'stop' };
  } };
  const strategies = [aiJudge({ provider, model: 'm', price: { input: 1, output: 1 }, limit: 1, savedIn: folder })(backed)];
  const cellOf = async (one: unknown) => (await evaluate({ cases, runs: [one], strategies })).cases[0]!.runs[0]!.cells.find(({ column }) => column === 'backed');

  it('is shown what the tools really returned', async () => {
    expect(await cellOf(await run([{ site: 'East' }]))).toMatchObject({ verdict: 'good' });
    expect(JSON.parse(sent[0]!)).toEqual({ question, answer: 'East is at 38115.', tools: [{ tool: 'read_site', input: { site: 'East' }, returned: { heat: 38115 } }] });
  });
  it('cannot tell without a tool, or after one that failed, whatever the answer says', async () => {
    const before = sent.length;
    for (const one of [await run([]), await run([{ site: 'East' }], { isBroken: true })]) expect(await cellOf(one)).toMatchObject({ verdict: 'cannot tell', why: 'no tool returned anything, so there is nothing that could back the answer' });
    expect(sent).toHaveLength(before);
  });
});
