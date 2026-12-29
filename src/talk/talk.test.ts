import { Agent, askHuman, defineTool } from 'agentfootprint';
import { mock, type LLMProvider, type LLMRequest } from 'agentfootprint/providers';
import { describe, expect, it } from 'vitest';

import { casesFrom, evaluate, evaluationText, type Strategy } from '../index.js';
import { InvalidTalkError, pretendedUser, script, talk, type Person, type PretendedUserSettings, type TalkingAgent } from './index.js';

/** Answers with the number of the question and its words, so everybody can see which turn an answer belongs to. */
const agent = (respond: (asked: readonly string[]) => unknown = (asked) => `${String(asked.length)}: ${asked.at(-1)!}`): TalkingAgent =>
  Agent.create({ provider: mock({ thinkingMs: 0, chunkDelayMs: 0, respond: ({ messages }: LLMRequest) => respond(messages.filter(({ role }) => role === 'user').map(({ content }) => content)) } as never), model: 'scripted' }).build();
const endless = (asked: number[] = []): Person => ({ next: (said) => { asked.push(said.length); return { says: `More, number ${String(said.length)}?` }; } });

describe('a talk', () => {
  it('goes turn by turn in one conversation, and every turn is a run that can be judged', async () => {
    const { runs, said, ended, steps } = await talk({ agent: agent(), person: script(['East?', 'And West?']) });
    expect({ said, ended }).toEqual({ said: [{ question: 'East?', answer: '1: East?' }, { question: 'And West?', answer: '2: And West?' }], ended: 'said all' });
    expect(casesFrom(runs).map(({ question, after }) => [question, after])).toEqual([['East?', undefined], ['And West?', ['East?']]]);
    const cases = [{ id: 'west', question: 'And West?', after: ['East?'], expect: { says: ['And West'] } }];
    expect((await evaluate({ cases, runs })).cases[0]!.result).toBe('right');
    expect(steps.join('\n')).toContain('The agent answers');
  });
  it('gives the same result every time with the same script', async () => {
    const results = await Promise.all([1, 2, 3].map(async () => {
      const { runs } = await talk({ agent: agent(), person: script(['East?', 'And West?', 'East?']) });
      return evaluationText(await evaluate({ cases: casesFrom(runs), runs }));
    }));
    expect(new Set(results).size).toBe(1);
  });
  it.each([[1], [3], [100]])('stops after %d turns when neither side ends it, and asks nobody for words that would reach nobody', async (atMost) => {
    const asked: number[] = [];
    const { runs, ended, why } = await talk({ agent: agent(), person: endless(asked), atMost });
    expect([runs.length, asked.length, ended, why]).toEqual([atMost, atMost, 'too long', `${String(atMost)} turns were the most it could take`]);
  });
  it('stops after 10 turns when you say nothing', async () => expect((await talk({ agent: agent(), person: endless() })).runs).toHaveLength(10));
  it('ends when the agent fails, and keeps that run too, as a wrong one', async () => {
    const breaks = agent((asked) => { if (asked.length === 2) throw new Error('no power'); return 'fine'; });
    const { runs, said, ended, why } = await talk({ agent: breaks, person: endless() });
    expect({ said, ended, why }).toEqual({ said: [{ question: 'More, number 0?', answer: 'fine' }, { question: 'More, number 1?' }], ended: 'no answer', why: 'the agent failed' });
    expect((await evaluate({ cases: casesFrom(runs), runs })).cases.map(({ result }) => result)).toEqual(['not tested', 'wrong']);
  });
  it('asks nobody for more words after the agent failed', async () => {
    const asked: number[] = [];
    await talk({ agent: agent(() => { throw new Error('no power'); }), person: endless(asked) });
    expect(asked).toEqual([0]);
  });
  it('ends when the agent says nothing', async () => expect(await talk({ agent: agent(() => ' '), person: endless() })).toMatchObject({ said: [{ question: 'More, number 0?' }], ended: 'no answer', why: 'the agent gave no answer, or waits for something' }));
  it('ends when the agent waits for something', async () => {
    const ask = defineTool({ name: 'ask', description: 'd', inputSchema: { type: 'object', properties: {} }, execute: () => askHuman('May I?') });
    const waits = Agent.create({ provider: mock({ thinkingMs: 0, chunkDelayMs: 0, replies: [{ toolCalls: [{ id: 'c', name: 'ask', args: {} }] }] as never }), model: 's' }).tool(ask).build();
    expect(await talk({ agent: waits, person: endless() })).toMatchObject({ ended: 'no answer', why: 'the agent gave no answer, or waits for something', runs: [expect.anything()] });
  });
  it('ends when a turn cannot be saved, and keeps the ones before it', async () => {
    const real = agent();
    // Fails before AgentFootprint has written anything down.
    const odd = new Proxy(real, { get: (all, key) => (key === 'followUp' ? () => Promise.reject(new Error('no')) : typeof all[key as never] === 'function' ? (all[key as never] as () => unknown).bind(all) : all[key as never]) });
    expect(await talk({ agent: odd, person: endless() })).toMatchObject({ ended: 'no answer', why: 'the agent failed, and this turn could not be saved', runs: [expect.anything()] });
  });
  it.each<[string, Person['next'], string]>([
    ['breaks down', ({ length }) => { if (length === 1) throw new Error('no idea'); return { says: 'Hello?' }; }, 'no idea'],
    ['says nothing', ({ length }) => ({ says: length === 1 ? ' ' : 'Hello?' }), 'the person said nothing'],
  ])('ends when the person %s, and keeps what was said', async (_, next, why) => expect(await talk({ agent: agent(), person: { next } })).toMatchObject({ ended: 'person failed', why, runs: [expect.anything()] }));
  it('does not let a person change what was said', async () => {
    const person: Person = { next: (said) => { (said as unknown[]).length = 0; return { says: 'Hello?' }; } };
    expect((await talk({ agent: agent(), person, atMost: 2 })).said).toHaveLength(2);
  });
  it('gives a person plain copies, which it may keep and change', async () => {
    const kept: unknown[] = [];
    const person: Person = { next: (said) => { kept.push(structuredClone(said)); for (const one of said) (one as { answer: string }).answer = 'changed'; return { says: 'Hello?' }; } };
    expect((await talk({ agent: agent(), person, atMost: 2 })).said.map(({ answer }) => answer)).toEqual(['1: Hello?', '2: Hello?']);
    expect(kept).toEqual([[], [{ question: 'Hello?', answer: '1: Hello?' }]]);
  });
  it('a script stays as it was when it was made', async () => {
    const lines = ['East?'];
    const person = script(lines);
    lines.push('And West?');
    expect((await talk({ agent: agent(), person })).said).toHaveLength(1);
  });
  it.each<[object, string]>([
    [{ agent: {} }, 'agent is an agent of AgentFootprint'],
    [{ person: {} }, 'person is who talks to the agent'],
    [{ atMost: 0 }, 'atMost is a whole number of turns, from 1 to 100'],
    [{ atMost: 101 }, 'atMost is a whole number of turns, from 1 to 100'],
    [{ atMost: 1.5 }, 'atMost is a whole number of turns, from 1 to 100'],
    [{ turns: 5 }, '"turns" means nothing here'],
  ])('refuses %j', async (wrong, why) => {
    const error = await talk({ agent: agent(), person: endless(), ...wrong }).catch((one: unknown) => one);
    expect(error).toBeInstanceOf(InvalidTalkError);
    expect((error as Error).message).toContain(why);
  });
  it.each([[[]], [['a', ' ']], ['a']])('refuses %j as a script', (lines) => expect(() => script(lines as never)).toThrow('a script is a list of what the person says'));
});

describe('a pretended user', () => {
  const price = { input: 2, output: 10 };
  /** Plays the person: gives one reply after the other. */
  function playing(replies: readonly (string | object)[], more: Partial<PretendedUserSettings> = {}) {
    const sent: LLMRequest[] = [];
    const provider: LLMProvider = { name: 'pretended', complete: async (request) => {
      const reply = replies[sent.length]!;
      sent.push(request);
      return { content: '', toolCalls: [], usage: { input: 1_000, output: 100 }, stopReason: 'stop', ...(typeof reply === 'string' ? { content: reply } : reply) };
    } };
    return { sent, person: pretendedUser({ provider, model: 'm', price, limit: 1, wants: 'to know which site is hotter', ...more }) };
  }
  const says = (text: string, ends = 'no'): string => JSON.stringify({ ends, says: text });

  it('talks until it has what it wants, and is told only what was said', async () => {
    const { sent, person } = playing([says('How hot is East?'), says(' And West? '), says('it told me both', 'got it')], { knows: 'there are two sites' });
    const { said, ended, why } = await talk({ agent: agent(), person });
    expect({ said: said.map(({ question }) => question), ended, why }).toEqual({ said: ['How hot is East?', 'And West?'], ended: 'got it', why: 'it told me both' });
    expect(sent.map(({ messages }) => JSON.parse(messages[0]!.content) as unknown)).toEqual([
      { said: [] },
      { said: [{ you: 'How hot is East?', program: '1: How hot is East?' }] },
      { said: [{ you: 'How hot is East?', program: '1: How hot is East?' }, { you: 'And West?', program: '2: And West?' }] },
    ]);
    for (const { systemPrompt } of sent) expect(systemPrompt).toContain('What you want: to know which site is hotter\nWhat you know: there are two sites');
  });
  it('can give up, and that is no verdict about the agent', async () => {
    const { person } = playing([says('How hot is East?'), says('it cannot help me', 'gave up')]);
    const { runs, ended } = await talk({ agent: agent(), person });
    expect(ended).toBe('gave up');
    expect((await evaluate({ cases: casesFrom(runs), runs })).counts).toMatchObject({ right: 0, wrong: 0 });
  });
  it('stops at the limit of turns, and is not paid for one more', async () => {
    const { sent, person } = playing([says('a?'), says('b?'), says('c?')]);
    expect((await talk({ agent: agent(), person, atMost: 2 })).ended).toBe('too long');
    expect(sent).toHaveLength(2);
  });
  it('never sends a call that could pass its limit in dollars, and says what it has spent', async () => {
    // The most a call can cost here is a little more than 0.04 dollars, and each one really costs 0.003.
    const { sent, person } = playing(Array.from({ length: 9 }, (_, at) => says(`${String(at)}?`)), { limit: 0.05 });
    const { ended, why, runs } = await talk({ agent: agent(), person });
    expect([ended, why]).toEqual(['person failed', 'the pretended user was not asked, because this call could have passed the limit of 0.05 dollars']);
    expect(runs).toHaveLength(sent.length);
    expect(person.spent()).toEqual({ dollars: expect.closeTo(0.003 * sent.length, 10) as number, calls: sent.length });
    expect(person.spent().dollars).toBeLessThanOrEqual(0.05);
  });
  it('counts a call that broke down with the most it could have cost, and does not wait for it for ever', async () => {
    const person = pretendedUser({ provider: { name: 'pretended', complete: () => Promise.reject(new Error('no line')) }, model: 'm', price, limit: 0.05, wants: 'to know something' });
    expect(await talk({ agent: agent(), person })).toMatchObject({ ended: 'person failed', why: 'no line' });
    expect(person.spent().dollars).toBeGreaterThan(0.04);
    expect(await talk({ agent: agent(), person })).toMatchObject({ ended: 'person failed', why: expect.stringContaining('could have passed the limit') as unknown });
  });
  it('counts a call without a receipt with the most it could have cost', async () => {
    const { person } = playing([{ content: says('a?'), usage: { input: 0, output: 0 } }]);
    await talk({ agent: agent(), person, atMost: 1 });
    expect(person.spent().dollars).toBeGreaterThan(0.04);
  });
  it.each<[string, string | object, string]>([
    ['a reply that was cut off', { content: says('How ho'), stopReason: 'max_tokens' }, 'the pretended user did not finish. It ended with "max_tokens"'],
    ['no JSON', 'How hot is East?', 'did not reply in the form it was asked for'],
    ['null', 'null', 'did not reply in the form it was asked for'],
    ['another ending', says('x', 'maybe'), 'did not reply in the form it was asked for'],
    ['no words', says(' '), 'did not reply in the form it was asked for'],
    ['an end before the beginning', says('it is all fine', 'got it'), 'the pretended user ended the talk before it began'],
  ])('fails, and says nothing to the agent, with %s', async (_, reply, why) => {
    const { runs, ended, why: said } = await talk({ agent: agent(), person: playing([reply]).person });
    expect({ runs, ended }).toEqual({ runs: [], ended: 'person failed' });
    expect(said).toContain(why);
  });
  it('reads JSON in a code fence', async () => expect((await talk({ agent: agent(), person: playing([`\`\`\`json\n${says('a?')}\n\`\`\``]).person, atMost: 1 })).said[0]!.question).toBe('a?'));
  it.each<[Partial<Record<keyof PretendedUserSettings | 'mood', unknown>>, string]>([
    [{ wants: ' ' }, 'wants says what the person wants'],
    [{ knows: 5 }, 'knows says what the person knows'],
    [{ limit: 0 }, 'limit is the most this person may spend'],
    [{ price: undefined }, 'price is needed for the limit'],
    [{ model: 'pretended' }, 'model must name the model itself'],
    [{ mood: 'angry' }, 'the pretended user has "mood", which means nothing here'],
  ])('refuses %j before anything is spent', (wrong, why) => expect(() => playing([], wrong as never)).toThrow(why));
});

it('answers of a talk go to your strategies, with what was said before', async () => {
  const { runs } = await talk({ agent: agent(), person: script(['East?', 'And West?']) });
  const remembers: Strategy = { name: 'remembers', judge: ({ before = [], answer }) => ({ verdict: answer.startsWith(String(before.length + 1)) ? 'good' : 'bad', why: 'x' }) };
  expect((await evaluate({ cases: casesFrom(runs), runs, strategies: [remembers] })).columns.at(-1)).toMatchObject({ counts: { good: 2 } });
});
