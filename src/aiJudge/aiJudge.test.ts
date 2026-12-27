import { chmodSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { LLMProvider, LLMRequest, LLMResponse } from 'agentfootprint/providers';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { Look, Opinion } from '../strategy/index.js';
import { aiJudge, helpful, meaning, tone, type JudgeSettings } from './index.js';

let folder: string;
beforeEach(() => { folder = mkdtempSync(join(tmpdir(), 'judge-')); });
afterEach(() => rmSync(folder, { recursive: true, force: true }));

const good = JSON.stringify({ why: 'it says so', verdict: 'good' });
const usage = { input: 500, output: 100 };
type Answer = (request: LLMRequest) => Partial<LLMResponse> | Promise<Partial<LLMResponse>>;
/** A connection that writes down what it is asked. */
function pretended(answer: Answer = () => ({}), more: Partial<LLMProvider> = {}) {
  const sent: LLMRequest[] = [];
  const provider: LLMProvider = { name: 'pretended', complete: async (request) => { sent.push(request); return { content: good, toolCalls: [], usage, stopReason: 'stop', ...(await answer(request)) }; }, ...more };
  return { sent, provider };
}
// One call sets (1,000 + its bytes) / 1,000,000 * 1 + 1,000 / 1,000,000 * 10 aside, a little over a cent, and really costs 0.0015.
const settings = (provider: LLMProvider, more: Partial<JudgeSettings> = {}): JudgeSettings => ({ provider, model: 'm-1', price: { input: 1, output: 10 }, limit: 1, savedIn: folder, maxTokens: 1_000, ...more });
const look = (more: Partial<Look> = {}): Look => ({ caseId: 'c', runId: 'r', question: 'How hot is East?', answer: 'It is at 38115.', expect: { says: [['38115', '38,115']], neverSays: ['North'] }, get recording(): never { throw new Error('the recording is none of its business'); }, ...more });
const many = (count: number): readonly Look[] => Array.from({ length: count }, (_, i) => look({ answer: `It is at ${String(i)}.` }));
const all = (strategy: { judge: (one: Look) => Opinion | Promise<Opinion> }, looks: readonly Look[]) => Promise.all(looks.map(async (one) => strategy.judge(one)));

describe('what leaves the computer', () => {
  it('is the question and the answer, never the recording or the names of things', async () => {
    const { sent, provider } = pretended();
    expect(await aiJudge(settings(provider))(tone).judge(look())).toEqual({ verdict: 'good', why: 'it says so' });
    expect(sent).toHaveLength(1);
    expect(sent[0]!.messages).toEqual([{ role: 'user', content: JSON.stringify({ question: 'How hot is East?', answer: 'It is at 38115.' }) }]);
    expect(sent[0]).toMatchObject({ model: 'm-1', maxTokens: 1_000 });
    for (const words of [tone.asks, tone.good, tone.bad, tone.cannotTell!]) expect(sent[0]!.systemPrompt).toContain(words);
  });
  it('is also the expected answer, but only for a column that asks for it', async () => {
    const { sent, provider } = pretended();
    const judge = aiJudge(settings(provider));
    await judge(meaning).judge(look());
    await judge(helpful).judge(look());
    expect(JSON.parse(sent[0]!.messages[0]!.content)).toMatchObject({ expected: { says: [['38115', '38,115']], neverSays: ['North'] } });
    expect(JSON.stringify(sent[1])).not.toMatch(/38,115|North/);
  });
  it.each([{ says: ['38115'] }, { neverSays: ['North'] }])('is asked when the case expects anything to compare with: %j', async (expected) => {
    const { sent, provider } = pretended();
    await aiJudge(settings(provider))(meaning).judge(look({ expect: expected }));
    expect(sent.map(({ messages }) => (JSON.parse(messages[0]!.content) as { expected: unknown }).expected)).toEqual([expected]);
  });
  it('is nothing when a case expects no words to compare with', async () => {
    const { sent, provider } = pretended();
    for (const expected of [{}, { says: [], uses: ['read_site'] }]) expect(await aiJudge(settings(provider))(meaning).judge(look({ expect: expected }))).toMatchObject({ verdict: 'cannot tell', why: 'the case does not say what the answer should say' });
    expect(sent).toEqual([]);
  });
  it('is a form too, where the provider can hold the model to one', async () => {
    const [with_, without] = [pretended(() => ({}), { carriesNativeOutputSchema: true, supportsNativeOutputSchema: (model) => model === 'm-1' }), pretended()];
    for (const { provider } of [with_, without]) await aiJudge(settings(provider, { savedIn: join(folder, String(provider === with_.provider)) }))(tone).judge(look());
    expect(with_.sent[0]!.outputFormat).toMatchObject({ type: 'json_schema', schema: { required: ['why', 'verdict'] } });
    expect(without.sent[0]).not.toHaveProperty('outputFormat');
  });
});

describe('every verdict is paid for once', () => {
  it('also by a judge that is started later, and the file can be read by a person', async () => {
    const { sent, provider } = pretended();
    const first = await aiJudge(settings(provider))(tone).judge(look());
    const later = aiJudge(settings(provider));
    expect(await later(tone).judge(look({ runId: 'another run with the same answer' }))).toEqual(first);
    expect(sent).toHaveLength(1);
    expect(later.spent()).toEqual({ dollars: 0, calls: 0, alreadyKnown: 1, notAsked: 0 });
    const [file, ...others] = readdirSync(folder);
    expect(others).toEqual([]);
    expect(JSON.parse(readFileSync(join(folder, file!), 'utf8'))).toMatchObject({ column: 'tone', question: 'How hot is East?', answer: 'It is at 38115.', verdict: 'good', why: 'it says so', model: 'm-1', dollars: 0.0015 });
  });
  it('also when the same answer comes up many times at once', async () => {
    const { sent, provider } = pretended();
    const judge = aiJudge(settings(provider));
    await all(judge(tone), Array.from({ length: 20 }, () => look()));
    expect(sent).toHaveLength(1);
    expect(judge.spent()).toMatchObject({ calls: 1, alreadyKnown: 19 });
  });
  it.each<[string, (provider: LLMProvider) => Promise<unknown>]>([
    ['the model', async (provider) => aiJudge(settings(provider, { model: 'm-2' }))(tone).judge(look())],
    ['the connection', async (provider) => aiJudge(settings({ ...provider, name: 'real' }))(tone).judge(look())],
    ['the words of the column', async (provider) => aiJudge(settings(provider))({ ...tone, good: 'Cheerful.' }).judge(look())],
    ['the question', async (provider) => aiJudge(settings(provider))(tone).judge(look({ question: 'How cold is East?' }))],
    ['the answer', async (provider) => aiJudge(settings(provider))(tone).judge(look({ answer: 'It is at 38116.' }))],
  ])('but it is asked again when %s changes', async (_, askAgain) => {
    const { sent, provider } = pretended();
    await aiJudge(settings(provider))(tone).judge(look());
    await askAgain(provider);
    expect(sent).toHaveLength(2);
  });
  it('and the expected answer matters only to the column that sees it', async () => {
    const { sent, provider } = pretended();
    const judge = aiJudge(settings(provider));
    for (const says of ['38115', '40000']) for (const column of [tone, meaning]) await judge(column).judge(look({ expect: { says: [says] } }));
    expect(sent).toHaveLength(3);
  });
  it('a call that failed is not remembered, so the same judge can ask again', async () => {
    let lost = true;
    const { sent, provider } = pretended(() => { if (lost) throw new Error('connection lost'); return {}; });
    const judge = aiJudge(settings(provider));
    await expect(judge(tone).judge(look())).rejects.toThrow('connection lost');
    lost = false;
    expect(await judge(tone).judge(look())).toMatchObject({ verdict: 'good' });
    expect(sent).toHaveLength(2);
  });
  it('the folder stays the same one when the program moves to another place', async () => {
    const [{ provider }, before] = [pretended(), process.cwd()];
    try {
      process.chdir(folder);
      const judge = aiJudge(settings(provider, { savedIn: 'verdicts' }));
      process.chdir(before);
      await judge(tone).judge(look());
    } finally {
      process.chdir(before);
    }
    expect(readdirSync(join(folder, 'verdicts'))).toHaveLength(1);
  });
  it('a folder that takes no files is refused before anything is paid', () => {
    chmodSync(folder, 0o500);
    try {
      expect(() => aiJudge(settings(pretended().provider))).toThrow(/EACCES|permission/);
    } finally {
      chmodSync(folder, 0o700);
    }
  });
  it('a saved file that cannot be read is an error with its name, not a new bill', async () => {
    const { sent, provider } = pretended();
    await aiJudge(settings(provider))(tone).judge(look());
    const file = join(folder, readdirSync(folder)[0]!);
    writeFileSync(file, '{"verdict": "splendid"');
    await expect(aiJudge(settings(provider))(tone).judge(look())).rejects.toThrow(file);
    expect(sent).toHaveLength(1);
  });
});

describe('the limit', () => {
  it('waits for the receipts of calls that are out, so many at once get as far as one by one', async () => {
    let [out, most] = [0, 0];
    const { sent, provider } = pretended(async () => { most = Math.max(most, ++out); await new Promise(setImmediate); out--; return {}; });
    const judge = aiJudge(settings(provider, { limit: 0.05 }));
    const ends = await Promise.allSettled(many(60).map(async (one) => judge(tone).judge(one)));
    // Three calls set 0.05 aside together. By receipt, each costs 0.0015.
    expect(most).toBeGreaterThan(1);
    expect(sent.length).toBeGreaterThan(20);
    expect(judge.spent().dollars).toBeLessThanOrEqual(0.05);
    expect(judge.spent()).toMatchObject({ calls: sent.length, notAsked: 60 - sent.length });
    expect(ends.filter(({ status }) => status === 'rejected')).toHaveLength(60 - sent.length);
    expect(ends.at(-1)).toMatchObject({ reason: { message: 'not asked, because this call could have passed the limit of 0.05 dollars' } });
  });
  it('is one for all columns, and what was not asked is asked by a judge with a higher one', async () => {
    const { sent, provider } = pretended(() => ({ usage: { input: 0, output: 0 } }));
    const judge = aiJudge(settings(provider, { limit: 0.03 }));
    for (const column of [helpful, tone]) await judge(column).judge(look());
    await expect(judge(meaning).judge(look())).rejects.toThrow('not asked');
    // Without a receipt, a call counts with the most it could have cost. So two fit, not twenty.
    expect(judge.spent()).toMatchObject({ calls: 2, notAsked: 1 });
    expect(judge.spent().dollars).toBeGreaterThan(0.02);
    await aiJudge(settings(provider))(meaning).judge(look());
    expect(sent).toHaveLength(3);
  });
  it('counts everyone who waited for a call that was then not sent as not asked', async () => {
    const { provider } = pretended();
    const judge = aiJudge(settings(provider, { limit: 0.001 }));
    const ends = await Promise.allSettled(Array.from({ length: 4 }, async () => judge(tone).judge(look())));
    expect(ends.map(({ status }) => status)).toEqual(Array(4).fill('rejected'));
    expect(judge.spent()).toEqual({ dollars: 0, calls: 0, alreadyKnown: 0, notAsked: 4 });
  });
  it('counts a call that failed with the most it could have cost, and lets the others go on', async () => {
    const { provider } = pretended(() => { throw new Error('connection lost'); });
    const judge = aiJudge(settings(provider, { limit: 0.03 }));
    const ends = await Promise.allSettled(many(5).map(async (one) => judge(tone).judge(one)));
    expect(ends.map((end) => (end.status === 'rejected' ? (end.reason as Error).message.slice(0, 9) : 'a verdict')).sort()).toEqual(['connectio', 'connectio', 'not asked', 'not asked', 'not asked']);
    expect(judge.spent()).toMatchObject({ calls: 2, notAsked: 3 });
    expect(readdirSync(folder)).toEqual([]);
  });
});
