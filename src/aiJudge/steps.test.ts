/** The AI judge as a flowchart: every way it can end, and what it says about its steps. */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { LLMProvider } from 'agentfootprint/providers';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ask as askStrategy, type Look } from '../strategy/index.js';
import type { Desk, Ticket } from './desk.js';
import { aiJudge, meaning, tone, type JudgeSettings } from './index.js';
import { lookOnce } from './lookOnce.js';
import { purseWith } from '../money/index.js';
import { shelfIn } from './shelf.js';
import { takeTurns } from './turns.js';

let folder: string;
beforeEach(() => { folder = mkdtempSync(join(tmpdir(), 'steps-')); });
afterEach(() => { rmSync(folder, { recursive: true, force: true }); vi.restoreAllMocks(); });

const says = (content: string): LLMProvider => ({ name: 'pretended', complete: async () => ({ content, toolCalls: [], usage: { input: 500, output: 100 }, stopReason: 'stop' }) });
const good = says(JSON.stringify({ why: 'it says so', verdict: 'good' }));
const lost: LLMProvider = { name: 'pretended', complete: async () => { throw new Error('connection lost'); } };
const settings = (more: Partial<JudgeSettings> = {}): JudgeSettings => ({ provider: good, model: 'm-1', price: { input: 1, output: 10 }, limit: 1, savedIn: folder, ...more });
const look: Look = { caseId: 'c', runId: 'r', question: 'SECRET QUESTION', answer: 'SECRET ANSWER', expect: {}, recording: {} as never };
/** The names of the steps a look went through, and how it ended. */
async function stepsOf(more: Partial<JudgeSettings> = {}, column = tone) {
  const { failed, why, verdict, steps: lines = [] } = await askStrategy(aiJudge(settings(more))(column), look);
  const end = failed ? why.replace('the strategy itself failed: ', '') : verdict;
  return { end, lines, names: lines.flatMap((line) => /^Stage \d+: .*?(?:began with|moved on to) (?:.*\/)?(.+)\.$/.exec(line)?.[1] ?? []) };
}
const [start, ask] = [['Look for a saved verdict', 'What is left to do?'], ['Set aside the most it can cost', 'Does it fit into the limit?']];

describe('the steps of one look', () => {
  it('lead to the model when nobody asked before, and to the saved verdict the next time', async () => {
    expect(await stepsOf()).toMatchObject({ end: 'good', names: [...start, ...ask, 'Send the question', 'Read the reply', 'Save the verdict'] });
    expect(await stepsOf()).toMatchObject({ end: 'good', names: [...start, 'Take the saved verdict'] });
  });
  it('end before the model when the call could pass the limit', async () => {
    expect(await stepsOf({ limit: 0.001 })).toMatchObject({ end: expect.stringContaining('not asked'), names: [...start, ...ask, 'Do not ask'] });
  });
  it('end at once when there is nothing to compare with', async () => {
    const { lines, ...rest } = await stepsOf({}, meaning);
    expect(rest).toEqual({ end: 'cannot tell', names: [...start, 'Say that it cannot tell'] });
    // It does not even look for a saved verdict.
    expect(lines.join()).not.toContain('known');
  });
  it('end without asking when the same was just not sent, because two that ask at once would both pay', async () => {
    const judge = aiJudge(settings({ limit: 0.001 }))(tone);
    const told = await Promise.all([askStrategy(judge, look), askStrategy(judge, look)]);
    expect(told.map(({ steps: lines = [] }) => [lines.some((line) => line.endsWith('Do not ask.')), lines.some((line) => line.endsWith('Do not ask the same again.'))])).toEqual([[true, false], [false, true]]);
  });
  it('stop where something failed, and save nothing', async () => {
    expect(await stepsOf({ provider: lost })).toMatchObject({ end: 'connection lost', names: [...start, ...ask, 'Send the question'] });
    expect(await stepsOf({ provider: says('What a nice answer!') })).toMatchObject({ end: expect.stringContaining('did not reply with a verdict'), names: [...start, ...ask, 'Send the question', 'Read the reply'] });
    expect((await stepsOf()).names).toContain('Send the question');
  });
  it('tell what it cost, and keep the question and the answer to themselves', async () => {
    const { lines } = await stepsOf();
    expect(lines).toContain('Step 1: Write dollars = 0.0015');
    expect(lines.join()).not.toContain('SECRET');
  });
  it('print nothing on the screen, not even when the connection is lost', async () => {
    const printed = (['error', 'warn', 'log', 'info'] as const).map((kind) => vi.spyOn(console, kind).mockImplementation(() => undefined));
    await stepsOf({ provider: lost });
    for (const kind of printed) expect(kind).not.toHaveBeenCalled();
  });
});

describe('a look lets go of everything, however it ends', () => {
  const deskWith = (count: Desk['count']): Desk => ({ settings: { ...settings(), maxTokens: 1_000 } as Desk['settings'], purse: purseWith(0.02), shelf: shelfIn(folder), turns: takeTurns(), count });
  const ticket = (): Ticket => ({ asked: { provider: 'p', model: 'm-1', instructions: 'i', message: 'm' }, about: { column: 'tone', question: 'q', answer: 'a' }, comparable: true });

  it('also when a step breaks after the money was set aside, so nobody waits for it for ever', async () => {
    let broken = true;
    const count = { get calls() { if (broken) throw new Error('broken'); return 0; }, set calls(_) { /* not counted here */ }, alreadyKnown: 0, notAsked: 0 };
    const desk = deskWith(count);
    // One call sets a little over a cent aside, so the second fits only when the first has let go.
    const [first, second] = [lookOnce(desk, ticket()), lookOnce(desk, { ...ticket(), asked: { ...ticket().asked, message: 'another' } })];
    await expect(first).rejects.toThrow('broken');
    await expect(second).rejects.toThrow(/broken|not asked/);
    broken = false;
    expect(desk.turns.ahead('anything')).toBeUndefined();
    await expect(lookOnce({ ...desk, purse: purseWith(1) }, ticket())).resolves.toEqual({ verdict: 'good', why: 'it says so' });
  });
});
