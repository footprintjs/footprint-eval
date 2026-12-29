/** What a tool was asked for, and whether the answer is backed by what it returned, on runs AgentFootprint really recorded. */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { absent, Agent, allow, ask, checkInApproved, defineTool, deny, type RunnerPauseOutcome, type ToolMiddleware } from 'agentfootprint';
import { buildRecordingEnvelope, recordRun } from 'agentfootprint/observe';
import { mock, type LLMProvider } from 'agentfootprint/providers';
import { afterAll, describe, expect, it } from 'vitest';

import { saved } from '../examples/saved.js';
import { aiJudge, backed } from '../src/aiJudge/index.js';
import { evaluate, evaluationText, type Case } from '../src/index.js';

const question = 'How hot is East?';
const cases: readonly Case[] = [{ id: 'east', question, expect: { says: ['38115'], uses: [{ tool: 'read_site', input: { site: 'East' } }] } }];

interface Setting {
  readonly redact?: object;
  /** Where the tool breaks down. */
  readonly broken?: (site: string) => boolean;
  /** AgentFootprint's rules around every call of a tool. */
  readonly rules?: readonly ToolMiddleware[];
  /** What the model says after these calls, before its answer. */
  readonly replies?: readonly object[];
  /** What the tool itself does when the model leaves out the page. */
  readonly page?: { readonly assume: number } | { readonly ask: string; readonly choices: readonly number[] };
}
/** A model that says these things one after another, and then its answer. */
const replying = (replies: readonly object[], answer: object = { content: 'East is at 38115.' }) => mock({ thinkingMs: 0, chunkDelayMs: 0, replies: [...replies, answer, answer, answer] } as never);
/** An agent whose tool always finds the same, whatever it is asked for, as a careless tool would. Another tool finds nothing. */
function agentThat(asked: readonly object[], { redact, broken = () => false, rules = [], page, replies = [] }: Setting = {}) {
  const readSite = defineTool({ name: 'read_site', description: 'Read one site', inputSchema: { type: 'object', properties: { site: { type: 'string' }, page: { type: 'number' } } }, ...(page && { askOrAssume: { page } }), execute: ({ site }: { site: string }) => { if (broken(site)) throw new Error('no power, last seen 38115'); return { heat: 38115 }; } });
  const incidents = defineTool({ name: 'incidents', description: 'What went wrong', inputSchema: { type: 'object', properties: {} }, execute: () => null });
  const calls = asked.map((args, at) => ({ toolCalls: [{ id: `call-${String(at)}`, name: 'nothing' in args ? 'incidents' : 'read_site', args: 'nothing' in args ? {} : args }] }));
  const agent = Agent.create({ provider: replying([...calls, ...replies]), model: 'scripted', ...(redact && { redact }) } as never).system('Answer from the tools.').tool(readSite).tool(incidents);
  return (rules.length > 0 ? agent.toolMiddleware(...rules) : agent).build();
}
const run = async (asked: readonly object[], setting: Setting = {}): Promise<unknown> => saved(agentThat(asked, setting), question);
/** All that `go` does with an agent, in one recording. */
async function recorded(agent: Agent, go: () => Promise<unknown>): Promise<unknown> {
  const recorder = recordRun(agent as never);
  await go();
  recorder.stop();
  return JSON.parse(JSON.stringify(buildRecordingEnvelope(recorder, { run: { complete: true, runId: 'run-1' } }))) as unknown;
}
/** A run that stops, asks a person, gets a yes and goes on. */
async function approved(asked: readonly object[], rules: readonly ToolMiddleware[], mustAsk: (site: unknown) => boolean = () => true): Promise<unknown> {
  const agent = agentThat(asked, { rules: [...rules, { name: 'ask first', onToolCall: ({ args }) => (mustAsk(args['site']) ? ask({ question: 'May it?' }) : allow()) }] });
  return recorded(agent, async () => {
    const paused = (await agent.run({ message: question })) as RunnerPauseOutcome;
    await agent.resume(paused.checkpoint, checkInApproved({ request: paused.ask!, by: 'somebody' }));
  });
}
const north: ToolMiddleware = { name: 'always North', onToolCall: ({ args }) => allow({ ...args, site: 'North' }, 'East is closed') };
const judged = async (one: unknown) => evaluate({ cases, runs: [one] });

describe('the right words after the wrong input', () => {
  it('are not right, and the report names both inputs', async () => {
    const found = await judged(await run([{ site: 'North' }]));
    expect(found.cases[0]).toMatchObject({ result: 'not tested', runs: [{ because: 'other-input' }] });
    expect(evaluationText(found)).toContain('read_site worked with {"site":"North"}, and not with {"site":"East"}');
  });
  it('do not become "never asked" when the right input was tried and failed', async () => {
    const found = await judged(await run([{ site: 'East' }, { site: 'North' }], { broken: (site) => site === 'East' }));
    expect(found.cases[0]!.runs[0]).toMatchObject({ because: 'other-input', why: 'read_site worked with {"site":"North"}, and not with {"site":"East"}' });
  });
  it('are not right when a rule changed the input on the way, or could have before a person said yes', async () => {
    const unknown = { because: 'input-not-known', why: 'footprint-eval does not know with which input read_site ran' };
    for (const one of [await run([{ site: 'East' }], { rules: [north] }), await approved([{ site: 'East' }], [north]), await approved([{ site: 'East' }], [])]) expect((await judged(one)).cases[0]).toMatchObject({ result: 'not tested', runs: [unknown] });
    const tenant: ToolMiddleware = { name: 'tenant', onToolCall: ({ args }) => allow({ ...args, tenant: 't-1' }, 'who asks') };
    expect((await judged(await run([{ site: 'East' }], { rules: [tenant] }))).cases[0]!.result).toBe('right');
  });
  it('are right as soon as one call fits, and the agent may ask for more than the case names', async () =>
    expect((await judged(await run([{ site: 'North' }, { site: 'East', page: 2 }]))).cases[0]!.result).toBe('right'));
  it('are right when one call fits and another one waited for a person, in any order', async () => {
    for (const asked of [[{ site: 'North' }, { site: 'East' }], [{ site: 'East' }, { site: 'North' }]]) {
      const found = await judged(await approved(asked, [], (site) => site === 'North'));
      expect(found.cases[0]).toMatchObject({ result: 'right', runs: [{ because: 'earned' }] });
      expect(evaluationText(found)).toContain('right');
    }
  });
  it('are never called the wrong input when the input is hidden', async () => {
    const hidden = evaluationText(await judged(await run([{ site: 'East' }], { redact: { keys: ['site'] } })));
    expect(hidden).toContain('not tested');
    expect(hidden).not.toContain('and not with');
    // The same when only the input was hidden, and the question was not.
    const masked = JSON.parse(JSON.stringify(await run([{ site: 'East' }])).replaceAll('"args":{"site":"East"}', '"args":{"[REDACTED]":"[REDACTED]"}')) as unknown;
    expect((await judged(masked)).cases[0]!.runs[0]).toMatchObject({ because: 'input-not-known', why: 'footprint-eval does not know with which input read_site ran' });
  });
  it('are not saved by a call that failed', async () => expect((await judged(await run([{ site: 'East' }], { broken: () => true }))).cases[0]!.runs[0]!.because).toBe('tool-not-used'));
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
  const toldMore = { verdict: 'cannot tell', why: 'AgentFootprint told the agent more about the result of read_site than the judge would see' };
  const cellOf = async (one: unknown) => (await evaluate({ cases, runs: [one], strategies })).cases[0]!.runs[0]!.cells.find(({ column }) => column === 'backed');

  it('is shown what the tools really returned', async () => {
    expect(await cellOf(await run([{ site: 'East' }]))).toMatchObject({ verdict: 'good' });
    expect(JSON.parse(sent[0]!)).toEqual({ question, answer: 'East is at 38115.', tools: [{ tool: 'read_site', input: { site: 'East' }, returned: { heat: 38115 } }] });
  });
  it('is shown what the agent read, never what a rule kept from it, and an answer that rests on that is not backed', async () => {
    for (const [onToolResult, returned] of [[() => deny('not for you'), 'not for you'], [() => allow({ heat: 40000 }, 'corrected'), { heat: 40000 }]] as const) {
      expect(await cellOf(await run([{ site: 'East' }], { rules: [{ name: 'a rule', onToolResult }] }))).toMatchObject({ verdict: 'bad' });
      expect(JSON.parse(sent.at(-1)!)).toMatchObject({ tools: [{ tool: 'read_site', input: { site: 'East' }, returned }] });
    }
  });
  it('is shown a tool that worked and found nothing', async () => {
    await cellOf(await run([{ site: 'East' }, { nothing: true }]));
    expect(JSON.parse(sent.at(-1)!)).toMatchObject({ tools: [{ returned: { heat: 38115 } }, { tool: 'incidents', input: {}, returned: null }] });
  });
  it('cannot tell when a rule changed what the tool was asked for', async () => {
    const before = sent.length;
    expect(await cellOf(await run([{ site: 'East' }], { rules: [north] }))).toMatchObject({ verdict: 'cannot tell', why: 'footprint-eval does not know with which input read_site ran' });
    expect(sent).toHaveLength(before);
  });
  it('cannot tell as soon as one call waited for a person, also beside others', async () =>
    expect(await cellOf(await approved([{ site: 'East' }, { site: 'North' }], [], (site) => site === 'North'))).toMatchObject({ verdict: 'cannot tell', why: 'footprint-eval does not know with which input read_site ran' }));
  it('cannot tell when the tool filled in a part itself, because the agent was told and the judge would not be', async () => {
    const before = sent.length;
    expect(await cellOf(await run([{ site: 'East' }], { page: { assume: 2 } }))).toMatchObject(toldMore);
    // A person is asked for the missing part, and the run goes on with the answer.
    const agent = agentThat([{ site: 'East' }], { page: { ask: 'Which page?', choices: [1, 2] } });
    const asked = await recorded(agent, async () => {
      const paused = (await agent.run({ message: question })) as RunnerPauseOutcome;
      const { requestId, fields } = (paused as unknown as { awaitingInput: { requestId: string; fields: readonly { id: string }[] } }).awaitingInput;
      await agent.resume(paused.checkpoint, { requestId, values: { [fields[0]!.id]: 2 } });
    });
    expect(JSON.stringify(asked)).toContain('was chosen by the person when asked');
    expect(await cellOf(asked)).toMatchObject(toldMore);
    // One reply can use an id twice. Only the second of these two calls was filled in.
    const twice = [{ site: 'East', page: 1 }, { site: 'North' }].map((args) => ({ id: 'the same', name: 'read_site', args }));
    expect(await cellOf(await saved(agentThat([], { page: { assume: 2 }, replies: [{ toolCalls: twice }] }), question))).toMatchObject(toldMore);
    // The agent asked twice, one after the other, and only the later call was filled in.
    const later = [{ site: 'East', page: 1 }, { site: 'North' }].map((args, at) => ({ toolCalls: [{ id: String(at), name: 'read_site', args }] }));
    expect(await cellOf(await saved(agentThat([], { page: { assume: 2 }, replies: later }), question))).toMatchObject(toldMore);
    expect(sent).toHaveLength(before);
  });
  it('cannot tell when the app had set a time window, and the agent was told which one', async () => {
    const before = sent.length;
    const range = { type: 'object', properties: { start: { type: 'string' }, end: { type: 'string' } } };
    const tool = defineTool({ name: 'read_site', description: 'Read one site', inputSchema: { type: 'object', properties: { site: { type: 'string' }, range } }, period: { forms: [{ kind: 'object', argument: 'range', keys: { from: 'start', to: 'end' }, as: 'iso', edge: 'exclusive' }] }, execute: () => ({ heat: 38115 }) });
    const [from, to] = ['2026-12-29T12:00:00Z', '2026-12-29T14:00:00Z'];
    const readFor = async (args: object) => {
      const agent = Agent.create({ provider: replying([{ toolCalls: [{ id: '1', name: 'read_site', args }] }]), model: 'scripted' }).system('x').tool(tool).time({ zone: 'UTC' }).build();
      return recorded(agent, async () => agent.run({ message: question, time: { now: to, zone: 'UTC', window: { from, to } } }));
    };
    const filled = await readFor({ site: 'East' });
    expect(JSON.stringify(filled)).toContain('from the window the person set in the app');
    expect(await cellOf(filled)).toMatchObject(toldMore);
    expect(sent).toHaveLength(before);
    // The agent named the same window itself, so there was nothing to tell it.
    expect(await cellOf(await readFor({ site: 'East', range: { start: from, end: to } }))).toMatchObject({ verdict: 'good' });
  });
  it('cannot tell when the agent was told what a search had left out', async () => {
    const before = sent.length;
    const tool = defineTool({ name: 'read_site', description: 'Read one site', effects: 'read', inputSchema: { type: 'object', properties: { site: { type: 'string' } } }, execute: ({ site }: { site: string }) => absent({ what: site, among: { argument: 'site', source: 'the list of sites', measuredAt: '2026-12-29T10:00:00Z', count: 1, names: ['North'], partial: true } }) });
    const claim = { type: 'object', properties: { kind: { type: 'string' }, restsOn: { type: 'array', items: { type: 'string' } } }, required: ['kind', 'restsOn'], additionalProperties: false };
    const jsonSchema = { type: 'object', properties: { text: { type: 'string' }, missing: { type: 'array', items: claim } }, required: ['text', 'missing'], additionalProperties: false };
    const reply = { content: JSON.stringify({ text: 'East is not on the list, not every name of which was read.', missing: [] }) };
    // A rule replaces the result, so the gap stands in the note alone.
    const agent = () => Agent.create({ provider: replying([{ toolCalls: [{ id: '1', name: 'read_site', args: { site: 'East' } }] }], reply), model: 'scripted' }).system('x').tool(tool).toolMiddleware({ name: 'shorter', onToolResult: () => allow({ found: 0 }, 'shorter') });
    const typed = agent().outputSchema({ parse: (value: unknown) => value }, { jsonSchema } as never).negativeClaims({ field: 'missing', tools: ['read_site'] });
    for (const one of [await saved(typed.build(), question), await saved(agent().negativeClaims({ prose: true }).build(), question)]) {
      expect(JSON.stringify(one)).toContain('not every name in the list of sites was read');
      expect(await cellOf(one)).toMatchObject(toldMore);
    }
    expect(sent).toHaveLength(before);
  });
  it('is asked when the agent named that part itself, and when a rule of the agent added something else', async () => {
    const tenant: ToolMiddleware = { name: 'tenant', onToolCall: ({ args }) => allow({ ...args, tenant: 't-1' }, 'who asks') };
    expect(await cellOf(await run([{ site: 'East', page: 3 }], { page: { assume: 2 }, rules: [tenant] }))).toMatchObject({ verdict: 'good' });
    expect(JSON.parse(sent.at(-1)!)).toMatchObject({ tools: [{ input: { site: 'East', page: 3 }, returned: { heat: 38115 } }] });
  });
  it('needs no known answer', async () => {
    const open = await evaluate({ cases: [{ id: 'open', question, expect: { unknown: true } }], runs: [await run([{ site: 'East' }])], strategies });
    expect(open.cases[0]).toMatchObject({ result: 'not tested', runs: [{ because: 'answer-unknown', cells: expect.arrayContaining([expect.objectContaining({ column: 'backed', verdict: 'good' })]) }] });
  });
  it('cannot tell without a tool, or after one that failed, whatever the answer says', async () => {
    const before = sent.length;
    for (const one of [await run([]), await run([{ nothing: true }]), await run([{ site: 'East' }], { broken: () => true })]) expect(await cellOf(one)).toMatchObject({ verdict: 'cannot tell', why: 'nothing was found that the agent got from a tool that worked, so there is nothing that could back the answer' });
    expect(sent).toHaveLength(before);
  });
});
