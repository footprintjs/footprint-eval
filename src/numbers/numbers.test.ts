import { describe, expect, it } from 'vitest';

import type { RecordedEvent, SavedRun } from '../recording/index.js';
import { admitPrices, numberChanges, numbersOf, type Prices } from './index.js';

const event = (type: string, payload: object, runtimeStageId?: string): RecordedEvent => ({ type: `agentfootprint.${type}`, payload, ...(runtimeStageId !== undefined && { meta: { runtimeStageId } }) });
interface Told { readonly seconds?: number; readonly calls?: readonly object[]; readonly tools?: number; readonly model?: string | undefined; readonly hasEnd?: boolean; readonly more?: Partial<SavedRun>; readonly compactions?: unknown; readonly lasted?: number }
const usage = { input: 100, output: 10 };
let last = 0;
/** A saved run that took so long and made these calls. */
function run(question: string, { seconds = 1, calls = [usage], tools = 0, model = 'm', hasEnd = true, more = {}, compactions, lasted }: Told = {}): SavedRun {
  const events = [
    ...calls.flatMap((one, at) => [event('stream.llm_start', { model, provider: 'anthropic' }, String(at)), event('stream.llm_end', { usage: one }, String(at))]),
    ...Array.from({ length: tools }, (_, at) => event('stream.tool_start', { toolName: 'find', toolCallId: String(at) })),
    ...(hasEnd ? [event('agent.turn_end', { durationMs: seconds * 1000 })] : []),
    ...(lasted === undefined ? [] : [{ ...event('error.fatal', {}), meta: { runOffsetMs: lasted * 1000 } }]),
  ];
  return { id: `r${String(last++)}`, question, answer: 'x', ownWords: true, whole: true, failed: !hasEnd, stoppedEarly: false, toolsUsed: [], recording: { events, snapshot: { sharedState: { compactions } } }, ...more };
}
const prices: Prices = { m: { input: 1, output: 5 } };
const without = ({ runs: _, ...rest }: ReturnType<typeof numbersOf>) => rest;

describe('what a version took', () => {
  it('is the time of a question and of the slowest run, and averages of the rest', () => {
    const saved = [run('a', { seconds: 1, tools: 2 }), run('b', { seconds: 9, calls: [usage, usage, usage] }), run('c', { seconds: 2, tools: 1 })];
    expect(without(numbersOf(saved, prices))).toEqual({ seconds: { middle: 4, slowest: 9 }, modelCalls: 5 / 3, toolCalls: 1, tokens: 550 / 3, dollars: { perRun: expect.closeTo(0.00025, 12), together: expect.closeTo(0.00075, 12), isAll: true }, notKnown: [] });
  });
  it('counts every question the same, however often it was asked', () => {
    const saved = [...[10, 11, 12, 13].map((seconds) => run('slow', { seconds, tools: 4 })), run('quick', { seconds: 1.5 })];
    expect(numbersOf(saved)).toMatchObject({ seconds: { middle: 6.5, slowest: 13 }, toolCalls: 2 });
  });
  it('takes half way between the two in the middle when there is no single one', () => expect(numbersOf([1, 2, 4, 9].map((seconds) => run('a', { seconds }))).seconds?.middle).toBe(3));
  it('has no dollars without a price, and no word about them', () => expect(without(numbersOf([run('a')]))).toEqual({ seconds: { middle: 1, slowest: 1 }, modelCalls: 1, toolCalls: 0, tokens: 110, notKnown: [] }));
  it('has nothing at all without a run', () => expect(without(numbersOf([]))).toEqual({ notKnown: [] }));

  it('prices every kind of token by its own price', () => {
    const cached = { input: 4, output: 52, cacheRead: 592, cacheWrite: 247, thinking: 20 };
    const { dollars } = numbersOf([run('a', { calls: [cached] })], { m: { input: 1, output: 5, cacheRead: 0.1, cacheWrite: 1.25, thinking: 5 } });
    expect(dollars!.together).toBeCloseTo((4 + 52 * 5 + 59.2 + 247 * 1.25 + 100) / 1e6, 14);
  });
});

describe('what is not known', () => {
  const one = (told: Told, given = prices) => numbersOf([run('a', told)], given);
  it('is said also when nobody asked for dollars', () => expect(numbersOf([run('a', { calls: [usage, {}] })])).toMatchObject({ notKnown: [{ what: 'a model call has no token counts', runs: 1 }] }));
  it('is never 0: a model call without counts leaves out the tokens and the dollars, and says so', () => {
    expect(without(one({ calls: [usage, {}] }))).toEqual({ seconds: { middle: 1, slowest: 1 }, modelCalls: 2, toolCalls: 0, dollars: { together: expect.closeTo(0.00015, 12), isAll: false }, notKnown: [{ what: 'a model call has no token counts', runs: 1 }] });
  });
  it.each([
    ['a model without a price', { model: 'other' }, 'there is no price for other'],
    ['a model that is called like something every object has', { model: 'constructor' }, 'there is no price for constructor'],
    ['a kind of token without a price', { calls: [{ ...usage, cacheRead: 5 }] }, 'the price of m has none for input out of the cache (cacheRead)'],
    ['thinking without a price', { calls: [{ ...usage, thinking: 5 }] }, 'the price of m has none for thinking'],
  ])('is the cost with %s', (_, told, what) => {
    const { dollars, notKnown, tokens } = one(told);
    // Not even "at least 0", because that reads like a price.
    expect(dollars).toEqual({ isAll: false });
    expect(notKnown).toEqual([{ what, runs: 1 }]);
    expect(tokens).toBeGreaterThan(0);
  });
  it('does not let a run that broke off look fast, and still counts what it spent', () => {
    const { seconds, modelCalls, dollars, notKnown } = numbersOf([run('a', { seconds: 5 }), run('b', { hasEnd: false })], prices);
    expect({ seconds, modelCalls }).toEqual({ seconds: { middle: 5, slowest: 5 }, modelCalls: 1 });
    expect(dollars).toEqual({ perRun: expect.closeTo(0.00015, 12), together: expect.closeTo(0.0003, 12), isAll: true });
    expect(notKnown).toEqual([{ what: 'there is no answer, and nobody knows what the rest would have taken', runs: 1 }]);
  });
  it('does not let an agent look fast that was stopped before it was done', () => {
    const { seconds, modelCalls, dollars, notKnown } = one({ more: { stoppedEarly: true } });
    expect([seconds, modelCalls, dollars]).toEqual([undefined, undefined, { together: expect.closeTo(0.00015, 12), isAll: true }]);
    expect(notKnown).toEqual([{ what: 'the agent was stopped before it was done, and nobody knows what the rest would have taken', runs: 1 }]);
  });
  it('counts a run without an answer like a usual one, or with what it had taken by then when that is more', () => {
    const answered = [1, 2, 6].map((seconds) => run('a', { seconds, tools: seconds }));
    const with_ = (told: Told) => numbersOf([...answered, run('a', { hasEnd: false, ...told })], prices);
    expect(with_({ lasted: 0.1 })).toMatchObject({ seconds: { middle: 2, slowest: 6 }, modelCalls: 1, toolCalls: 3, tokens: 110 });
    expect(with_({ lasted: 90, tools: 43, calls: [usage, usage, usage, {}, usage] })).toMatchObject({ seconds: { middle: 4, slowest: 90 }, modelCalls: 2, toolCalls: 13, tokens: 192.5, dollars: { perRun: expect.closeTo((3 * 0.00015 + 0.0006) / 4, 12) } });
    // Two of its calls are not among the steps.
    expect(with_({ calls: [usage, usage, usage], compactions: [{ summarizerTokens: {} }, { summarizerTokens: {} }] }).modelCalls).toBe(2);
    // Stopped at a limit, it has an end of its own.
    expect(numbersOf([...answered, run('a', { seconds: 30, more: { stoppedEarly: true } })]).seconds).toEqual({ middle: 4, slowest: 30 });
  });
  it('measures a run by the other questions when its own never got an answer', () => {
    const lost = (tools: number) => numbersOf([run('a', { tools: 2 }), run('b', { tools: 4 }), run('c', { tools, hasEnd: false })]).toolCalls;
    expect([lost(0), lost(3), lost(9)]).toEqual([3, 3, 5]);
  });
  it('is what a file cost that could not be read', () => {
    expect(numbersOf([], prices, 1)).toMatchObject({ dollars: { isAll: false }, notKnown: [{ what: 'the file was not read, so nothing of it counts here', runs: 1 }] });
    expect(numbersOf([], prices, 1).dollars).not.toHaveProperty('together');
    expect(numbersOf([run('a')], prices, 2)).toMatchObject({ dollars: { perRun: expect.closeTo(0.00015, 12), together: expect.closeTo(0.00015, 12), isAll: false }, notKnown: [{ runs: 2 }] });
  });
  it('is an average as soon as one run with an answer does not have the number, because the long runs are often the ones without it', () => {
    const runs = [run('a'), run('a', { calls: [usage, {}] }), run('b')];
    expect(without(numbersOf(runs, prices))).toEqual({ seconds: { middle: 1, slowest: 1 }, modelCalls: 5 / 4, toolCalls: 0, dollars: { together: expect.closeTo(0.00045, 12), isAll: false }, notKnown: [{ what: 'a model call has no token counts', runs: 1 }] });
    // Nobody knows how long a run was that is not whole.
    expect(without(numbersOf([run('a'), run('a', { more: { whole: false } })]))).toEqual({ notKnown: [{ what: 'the recording is not whole, so nothing of it counts here', runs: 1 }] });
  });
  it('is 0 dollars only when the price is 0', () => expect(one({}, { m: { input: 0, output: 0 } }).dollars).toEqual({ perRun: 0, together: 0, isAll: true }));
  it('is the cost when there is no run at all, and not 0 dollars', () => expect(without(numbersOf([], prices))).toEqual({ dollars: { isAll: false }, notKnown: [] }));
  it('says nothing about a recording that is not whole, not even its steps', () => {
    const { runs: [first], dollars } = one({ more: { whole: false } });
    expect(first).toMatchObject({ steps: [], notKnown: ['the recording is not whole, so nothing of it counts here'] });
    expect(dollars).toEqual({ isAll: false });
  });
  it('knows that the model was asked for a summary, and that the tokens of it are missing', () => {
    const { modelCalls, tokens, dollars, notKnown } = one({ compactions: [{ summarizerTokens: { input: 900, output: 90 } }, { strategy: 'sliding-window' }, null] });
    expect({ modelCalls, tokens, dollars }).toEqual({ modelCalls: 2, tokens: undefined, dollars: { together: expect.closeTo(0.00015, 12), isAll: false } });
    expect(notKnown[0]!.what).toMatch(/^a summary/);
  });
  it('is a time that is not recorded, and a run in which no model call is', () => {
    expect(one({ seconds: NaN })).toMatchObject({ modelCalls: 1, notKnown: [{ what: 'the time is not recorded' }] });
    expect(one({ seconds: NaN }).seconds).toBeUndefined();
    expect(one({ calls: [] }).modelCalls).toBeUndefined();
    expect(one({ calls: [] }).notKnown).toEqual([{ what: 'no model call is recorded', runs: 1 }]);
  });
});

describe('two versions', () => {
  const questions = ['a', 'b', 'c', 'd', 'e'];
  const version = (told: (question: number, round: number) => Told, rounds = 3) => numbersOf(questions.flatMap((question, at) => Array.from({ length: rounds }, (_, round) => run(question, told(at, round)))), prices);
  // Some questions take long, and no two runs are alike.
  const seconds = (at: number, round: number): number => 1 + at + ((at * 7 + round * 5) % 4) / 10;
  const old = version((at, round) => ({ seconds: seconds(at, round), tools: 1 + (at % 2) }));
  const changes = (now: ReturnType<typeof version>) => Object.fromEntries(numberChanges(old, now).map(({ what, change, mayBeChance }) => [what, mayBeChance ? 'chance' : change]));
  const nothing = { seconds: 'same', modelCalls: 'same', toolCalls: 'same', tokens: 'same', dollars: 'same' };

  it('names the one that is twice as slow, and only its time', () => expect(changes(version((at, round) => ({ seconds: 2 * seconds(at, round), tools: 1 + (at % 2) })))).toEqual({ ...nothing, seconds: 'more' }));
  it('names needless calls, and what they cost', () => {
    expect(changes(version((at, round) => ({ seconds: seconds(at, round), tools: 2 + (at % 2), calls: [usage, usage] })))).toEqual({ seconds: 'same', modelCalls: 'more', toolCalls: 'more', tokens: 'more', dollars: 'more' });
  });
  it('names what got better too', () => expect(changes(version((at, round) => ({ seconds: seconds(at, round) / 2, tools: 0 })))).toEqual({ ...nothing, seconds: 'less', toolCalls: 'less' }));
  it('names nothing between a version and itself, in whatever order its runs come', () => {
    expect(changes(old)).toEqual(nothing);
    expect(changes(version((at, round) => ({ seconds: seconds(at, round + 1), tools: 1 + (at % 2) })))).toEqual({ ...nothing, seconds: expect.stringMatching(/chance|same/) });
  });
  it('calls one slow question a matter of chance, though the average moved a lot', () => {
    const now = version((at, round) => ({ seconds: seconds(at, round), tools: at === 4 && round === 0 ? 40 : 1 + (at % 2) }));
    expect(numberChanges(old, now).find(({ what }) => what === 'toolCalls')).toMatchObject({ change: 'more', mayBeChance: true });
  });
  it('compares only questions that both answered', () => {
    const now = numbersOf([...questions.slice(1).map((question) => run(question, { seconds: 1 })), run('new', { seconds: 100 })], prices);
    expect(numberChanges(old, now)[0]).toMatchObject({ before: expect.closeTo(3.65, 6), after: 1 });
  });
  const many = (question: string, count: number, seconds: number, tools = 0) => Array.from({ length: count }, (_, at) => run(question, { seconds: seconds + at / 100, tools }));
  it('names twice as slow and needless calls also when a quick question was asked more often than before', () => {
    const [before, now] = [numbersOf([...many('slow', 10, 10, 4), ...many('quick', 5, 1)]), numbersOf([...many('slow', 5, 20, 5), ...many('quick', 10, 2, 1)])];
    expect(numberChanges(before, now).filter(({ change }) => change !== 'same')).toMatchObject([
      { what: 'seconds', before: expect.closeTo(5.53, 1), after: expect.closeTo(11.03, 1), change: 'more', mayBeChance: false },
      { what: 'toolCalls', before: 2, after: 3, change: 'more', mayBeChance: false },
    ]);
  });
  it('names twice as slow and one call more also when one old run hung, and says in how many questions', () => {
    const twelve = Array.from({ length: 12 }, (_, at) => at);
    const version = (secondsOf: (at: number) => number, toolsOf: (at: number) => number) => numbersOf(twelve.map((at) => run(`q${String(at)}`, { seconds: secondsOf(at), tools: toolsOf(at) })));
    const [before, now] = [version((at) => (at === 0 ? 62 : 2 + at / 10), (at) => (at === 0 ? 40 : 2)), version((at) => 4 + at / 5, () => 3)];
    expect(numberChanges(before, now).filter(({ change }) => change !== 'same')).toMatchObject([
      { what: 'seconds', before: expect.closeTo(7.55, 1), after: expect.closeTo(5.1, 1), change: 'more', questions: { thisWay: 11, of: 12 }, mayBeChance: false },
      { what: 'toolCalls', before: expect.closeTo(5.17, 1), after: 3, change: 'more', questions: { thisWay: 11, of: 12 }, mayBeChance: false },
    ]);
  });
  it('counts the one question as "more" when one old run went in circles, and never says "in 0 of 1 question"', () => {
    const eight = (tools: (at: number) => number) => numbersOf(Array.from({ length: 8 }, (_, at) => run('a', { tools: tools(at) })));
    expect(numberChanges(eight((at) => (at === 0 ? 40 : 1)), eight(() => 2)).find(({ what }) => what === 'toolCalls')).toMatchObject({ before: 47 / 8, after: 2, change: 'more', questions: { thisWay: 1, of: 1 }, mayBeChance: false });
  });
  it('names a version that is three times as slow on four of ten questions, though the other six are a little faster', () => {
    const ten = Array.from({ length: 10 }, (_, at) => at);
    const [before, now] = [numbersOf(ten.flatMap((at) => many(`q${String(at)}`, 5, 1 + at))), numbersOf(ten.flatMap((at) => many(`q${String(at)}`, 5, at >= 6 ? 3 * (1 + at) : 1 + at - 0.005)))];
    expect(numberChanges(before, now)[0]).toMatchObject({ what: 'seconds', change: 'more', mayBeChance: false });
  });
  it.each([[7, true], [8, false]])('shares one time in 20 among all five numbers: %i questions asked once, twice as slow, may be chance: %s', (count, mayBeChance) => {
    const once = (factor: number) => numbersOf(Array.from({ length: count }, (_, at) => run(`q${String(at)}`, { seconds: factor * (1 + at) })), prices);
    expect(numberChanges(once(1), once(2))[0]).toMatchObject({ what: 'seconds', change: 'more', mayBeChance });
  });
  const sixteen = Array.from({ length: 16 }, (_, at) => `q${String(at)}`);
  const cheap = (what: string, before: ReturnType<typeof numbersOf>, after: ReturnType<typeof numbersOf>) => numberChanges(before, after).find((one) => one.what === what);
  it('does not call a version cheaper by those of its runs whose cost is known', () => {
    const [dear, half] = [{ calls: [usage, usage] }, { calls: [usage] }];
    // Half of the questions, and one run in five of a single one.
    for (const [rounds, isUnknown] of [[1, (at: number) => at % 2 === 0], [5, (at: number, round: number) => at === 0 && round === 0]] as const) {
      const all = (told: (at: number, round: number) => Told) => numbersOf(sixteen.flatMap((question, at) => Array.from({ length: rounds }, (_, round) => run(question, told(at, round)))), prices);
      const [before, after] = [all(() => dear), all((at, round) => (isUnknown(at, round) ? { calls: [usage, {}, {}, {}, {}, {}] } : half))];
      expect([cheap('tokens', before, all(() => half)), cheap('dollars', before, all(() => half))]).toMatchObject([{ change: 'less', mayBeChance: false }, { change: 'less', mayBeChance: false }]);
      expect([cheap('tokens', before, after), cheap('dollars', before, after), cheap('dollars', after, before)]).toEqual([{ what: 'tokens', change: 'not known' }, { what: 'dollars', change: 'not known' }, { what: 'dollars', change: 'not known' }]);
      expect(cheap('modelCalls', before, after)).toMatchObject({ before: 2 });
    }
    expect(cheap('dollars', numbersOf([...sixteen.map((question) => run(question, dear)), run('old', { calls: [{}] })], prices), numbersOf([...sixteen.map((question) => run(question, half)), run('new', { calls: [{}] })], prices))).toMatchObject({ change: 'less', mayBeChance: false });
  });
  describe('with runs that were stopped or broke off', () => {
    const five = (told: (round: number, at: number) => Told) => numbersOf(questions.flatMap((question, at) => Array.from({ length: 5 }, (_, round) => run(question, told(round, at)))), prices);
    const [before, short] = [five(() => ({ tools: 3 })), { tools: 1 }];
    const calls = (now: ReturnType<typeof numbersOf>, old = before) => cheap('toolCalls', old, now);
    it.each([['stopped', { more: { stoppedEarly: true } }], ['broke off', { hasEnd: false }]])('counts the long ones as long: %s', (_, unfinished) => {
      const circles = (tools: number) => ({ tools, ...unfinished });
      expect(calls(five((round) => (round < 3 ? circles(9) : short)))).toMatchObject({ before: 3, after: 5.8, change: 'more', questions: { thisWay: 5, of: 5 }, mayBeChance: false });
      expect(calls(before, five((round) => (round < 3 ? circles(9) : short)))).toMatchObject({ before: 5.8, after: 3, change: 'less', mayBeChance: false });
      // One of five leaves the others clear. When it turned the averages round, they show it.
      expect(calls(five((round) => (round < 1 ? circles(9) : short)))).toMatchObject({ after: 2.6, change: 'less', mayBeChance: false });
      expect(calls(five((round) => (round < 1 ? circles(40) : short)))).toMatchObject({ before: 3, after: 8.8, change: 'less', questions: { thisWay: 5, of: 5 }, mayBeChance: false });
      // The others take the same as before.
      expect(calls(five((round) => (round < 3 ? circles(12) : { tools: 3 })))).toMatchObject({ before: 3, after: 8.4, change: 'more', mayBeChance: false });
      expect(calls(five((round, at) => (round + at === 0 ? circles(12) : { tools: 3 })))).toMatchObject({ before: 3, after: expect.closeTo(3.36, 9), change: 'more', mayBeChance: true });
      // Those that ended early say nothing, however many they are.
      expect(calls(five((round, at) => (round + at === 0 ? circles(0) : { tools: 3 })))).toEqual({ what: 'toolCalls', before: 3, after: 3, change: 'same' });
      expect(calls(five((round) => (round < 3 ? circles(0) : { tools: 6 })))).toMatchObject({ before: 3, after: 6, change: 'more', mayBeChance: true });
      expect(calls(five((round) => (round < 3 ? circles(0) : short)))).toMatchObject({ before: 3, after: 1, change: 'less', mayBeChance: true });
    });
    const once = (told: (at: number) => Told) => numbersOf(sixteen.map((question, at) => run(question, told(at))));
    const lost = (tools: number): Told => ({ tools, hasEnd: false });
    it('counts a question that one version never answered when it had taken more than usual, and leaves out one that neither did', () => {
      const three = once(() => ({ tools: 3 }));
      expect(calls(once((at) => (at < 6 ? lost(9) : short)), three)).toMatchObject({ before: 3, after: 4, questions: { of: 16 }, mayBeChance: true });
      expect(calls(once((at) => (at < 6 ? lost(2) : short)), three)).toMatchObject({ before: 3, after: 1, change: 'less', leftOut: 6, questions: { thisWay: 10, of: 16 }, mayBeChance: true });
      expect(calls(once((at) => (at < 1 ? lost(99) : short)), once((at) => (at < 1 ? lost(5) : { tools: 3 })))).toMatchObject({ before: 3, after: 1, change: 'less', leftOut: 1, questions: { thisWay: 15, of: 16 }, mayBeChance: true });
      // The same the other way round, and neither says anything about a question at which both broke off at once.
      expect(calls(three, once((at) => (at < 6 ? lost(2) : short)))).toMatchObject({ before: 1, after: 3, change: 'more', leftOut: 6, questions: { thisWay: 10, of: 16 }, mayBeChance: true });
      expect(calls(once((at) => (at < 1 ? lost(0) : short)), once((at) => (at < 1 ? lost(0) : { tools: 3 })))).toMatchObject({ before: 3, after: 1, leftOut: 1, questions: { thisWay: 15, of: 16 }, mayBeChance: false });
      expect(calls(once(() => lost(2)), three)).toEqual({ what: 'toolCalls', change: 'not known' });
    });
    it('says how many questions are left out because a version never answered them, also when the rest is the same', () => {
      const repaired = [once((at) => (at < 1 ? lost(0) : short)), once((at) => (at < 1 ? { tools: 28 } : short))] as const;
      expect(numberChanges(...repaired).find(({ what }) => what === 'toolCalls')).toEqual({ what: 'toolCalls', before: 1, after: 1, change: 'same', leftOut: 1 });
      expect(calls(once(() => short), once(() => short))).not.toHaveProperty('leftOut');
      expect(calls(once((at) => (at < 1 ? { tools: 28 } : short)), once((at) => (at < 1 ? lost(0) : { tools: 3 })))).toMatchObject({ change: 'less', leftOut: 1, mayBeChance: false });
    });
    it('says so too of a question that only one version was asked', () => {
      const [fifteen, all] = [(tools: number) => numbersOf(sixteen.slice(1).map((question) => run(question, { tools }))), (tools: number) => numbersOf(sixteen.map((question, at) => run(question, { tools: at < 1 ? 100 : tools })))];
      expect(calls(all(3), fifteen(8))).toEqual({ what: 'toolCalls', before: 8, after: 3, change: 'less', leftOut: 1, questions: { thisWay: 15, of: 16 }, mayBeChance: false });
      expect(calls(fifteen(3), all(8))).toMatchObject({ before: 8, after: 3, change: 'less', leftOut: 1, questions: { of: 16 } });
      expect(calls(all(3), fifteen(3))).toEqual({ what: 'toolCalls', before: 3, after: 3, change: 'same', leftOut: 1 });
    });
    it('knows of a version that never answered only what is clear all the same', () => {
      const three = once(() => ({ tools: 3 }));
      expect(calls(once((at) => lost(at < 1 ? 4 : 2)), three)).toEqual({ what: 'toolCalls', change: 'not known' });
      expect(calls(three, once((at) => lost(at < 1 ? 4 : 2)))).toEqual({ what: 'toolCalls', change: 'not known' });
      expect(calls(once(() => lost(9)), three)).toMatchObject({ before: 3, after: 9, change: 'more', mayBeChance: false });
      // It answered other questions, but none that stands in these numbers.
      expect(calls(once((at) => (at < 1 ? lost(4) : { tools: 3 })), once((at) => (at < 1 ? { tools: 3 } : lost(1))))).toEqual({ what: 'toolCalls', change: 'not known' });
    });
    it('says no clear word when all runs together had taken the opposite by then', () => {
      const ten = (told: (round: number) => Told) => numbersOf(sixteen.flatMap((question) => Array.from({ length: 10 }, (_, round) => run(question, told(round)))));
      // Every old run with an answer asks 21 times, every new one 20 times. But one old run in ten broke off at once.
      const [old, now] = [ten((round) => (round === 0 ? lost(0) : { tools: 21 })), ten(() => ({ tools: 20 }))];
      expect(calls(now, old)).toMatchObject({ before: 21, after: 20, change: 'less', mayBeChance: true });
      expect(calls(now, ten(() => ({ tools: 21 })))).toMatchObject({ change: 'less', mayBeChance: false });
    });
  });
  describe('in a conversation', () => {
    const asked = (...before: readonly (string | undefined)[]): Pick<Told, 'more'> => ({ more: { before: before.map((question) => (question === undefined ? undefined : { question })) } });
    const five = (question: string, told: Told): SavedRun[] => Array.from({ length: 5 }, () => run(question, told));
    const alone = questions.flatMap((question) => five(question, { tools: 3 }));
    const west = (tools: number, ...before: readonly (string | undefined)[]): SavedRun[] => five('And West?', { tools, ...asked(...before) });
    const said = (old: readonly SavedRun[], late: readonly SavedRun[]) => numberChanges(numbersOf([...alone, ...old]), numbersOf([...alone, ...late])).find(({ what }) => what === 'toolCalls');
    it('the same words after something else are another question', () => {
      expect(numbersOf([...west(1, 'East?'), ...west(9, 'North?').slice(0, 1)]).toolCalls).toBe(5);
      expect(said(west(1, 'East?'), west(1, 'East?'))).toEqual({ what: 'toolCalls', before: expect.any(Number), after: expect.any(Number), change: 'same' });
      expect(said(west(1, 'East?'), west(9, 'North?'))).toEqual({ what: 'toolCalls', before: 3, after: 3, change: 'same', leftOut: 2 });
      expect(said(west(1, 'East?'), west(9, 'East?'))).toMatchObject({ change: 'more', questions: { thisWay: 1, of: questions.length + 1 } });
      expect(said(west(1), west(9, 'East?'))).toMatchObject({ change: 'same', leftOut: 2 });
    });
    it('nothing is compared while nobody knows which questions belong together', () => {
      const unsure = { what: 'toolCalls', change: 'not known' };
      for (const [old, late] of [[west(1, undefined), west(9, 'East?')], [west(1, 'East?'), west(9, undefined)], [west(1, undefined), west(1, undefined)], [west(1, 'North?', undefined), west(1, 'East?', 'North?')]] as const) expect(said(old, late)).toEqual(unsure);
      // The other version was never asked these words, so there is nothing to mix up.
      expect(said(west(1, undefined), [])).toMatchObject({ change: 'same', leftOut: 1 });
      expect(said([], west(1, undefined))).toMatchObject({ change: 'same', leftOut: 1 });
    });
    it('what each run took is known all the same, with a word about it', () => {
      const { toolCalls, notKnown, runs } = numbersOf(west(2, 'East?', undefined));
      expect([toolCalls, notKnown, runs[0]!.after]).toEqual([2, [{ what: 'it is not known what was asked before, so this is not compared with another version', runs: 5 }], ['East?', null]]);
      for (const before of [[], undefined]) expect(numbersOf([run('a', { more: before === undefined ? {} : { before } })]).runs[0]).not.toHaveProperty('after');
      expect(numbersOf([run('a', { more: { ...asked('East?').more, whole: false } })]).runs[0]).toMatchObject({ after: ['East?'] });
      expect(numbersOf([run('a', { ...asked('East?'), hasEnd: false })]).runs[0]).toMatchObject({ after: ['East?'] });
    });
  });
  it('says what cannot be compared, and leaves out dollars when a side has no price', () => {
    const blind = numbersOf(questions.map((question) => run(question, { calls: [{}] })));
    expect(numberChanges(old, blind).map(({ what, change }) => [what, change])).toEqual([['seconds', expect.any(String)], ['modelCalls', 'same'], ['toolCalls', 'less'], ['tokens', 'not known']]);
  });
});

describe('a price', () => {
  it.each([
    [undefined, 'price must name your models'],
    [[], 'price must name your models'],
    [{ m: 3 }, 'must be { input, output }'],
    [{ m: { input: 1 } }, 'has no output'],
    [{ input: 1, output: 5 }, 'the price of "input" must be'],
    [{ m: { input: 1, output: -5 } }, 'for output must be a number, 0 or more'],
    [{ m: { input: 1, output: '5' } }, 'for output must be a number, 0 or more'],
    [{ m: { input: 1, output: 5, cached: 1 } }, 'has a "cached", and only'],
  ])('is refused when it cannot be one: %j', (given, why) => expect(() => admitPrices(given)).toThrow(why as string));
  it('is taken as it is now, and one that is left out counts as none', () => {
    const given = { m: { input: 1, output: 5, cacheRead: undefined } };
    const taken = admitPrices(given);
    given.m.input = 99;
    expect(taken).toEqual({ m: { input: 1, output: 5 } });
  });
});
