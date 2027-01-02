/** Whole flowcharts of every kind: what was asked, what went out in the end, and whose the steps inside are. */
import { InMemoryStore, MEMORY_STRATEGIES, MEMORY_TYPES, defineMemory } from 'agentfootprint/memory';
import { buildRecordingEnvelope, readOuterRun, recordRun } from 'agentfootprint/observe';
import { describe, expect, it } from 'vitest';

import { saved } from '../examples/saved.js';
import { evaluate } from '../src/index.js';
import { recorded } from '../src/oneTurn/index.js';
import { inOrder, readAll, readRecording, stepsOf, toolCalls, workedCalls, workersIn, type SavedRun } from '../src/recording/index.js';
import { agentThat, callThat, either, flow, inARow, looks, net, ownSteps, sideBySide, twice, type Build } from './support/wholeFlowcharts.js';

const question = 'When does it open?';
const read = async (chart: Parameters<typeof saved>[0]): Promise<SavedRun> => readRecording(await saved(chart, question)) as SavedRun;
const kinds: Readonly<Record<string, readonly [() => Parameters<typeof saved>[0], string, readonly string[]]>> = {
  'a single call of a model': [() => callThat('At 8.'), 'At 8.', ['.']],
  'a workflow': [() => flow(agentThat('At 7.'), agentThat('At 8.')), 'At 8.', ['step-1', 'step-2']],
  'a workflow with one agent in it': [() => flow(agentThat('At 8.')), 'At 8.', ['step-1']],
  'steps in a row': [() => inARow(agentThat('At 7.'), callThat('At 8.')), 'At 8.', ['step-1', 'step-2']],
  'one row in another': [() => inARow(inARow(agentThat('At 6.'), callThat('At 7.')) as never, callThat('At 8.')), 'At 8.', ['step-1/step-1', 'step-1/step-2', 'step-2']],
  'two side by side, joined by a function': [() => sideBySide(agentThat('At 7.'), agentThat('at 8.')), 'At 7. and at 8.', ['left', 'right']],
  'two side by side, joined by a model': [() => sideBySide(agentThat('At 7.'), agentThat('At 9.'), { provider: providerOf('At 8.'), model: 'm', prompt: 'Join them.' } as never), 'At 8.', ['left', 'right', 'merge']],
  'the same agent twice': [() => twice(agentThat('', { replies: [looks, { content: 'At 7.' }, looks, { content: 'At 8.' }] })), 'At 8.', ['body']],
  'one of two ways': [() => either(false, agentThat('At 7.'), agentThat('At 8.')), 'At 8.', ['one', 'other']],
  'a net that comes together': [() => net({ a: agentThat('At 6.'), b: agentThat('At 7.'), c: agentThat('At 8.') }, ['a', 'c'], ['b', 'c']), 'At 8.', ['a', 'b', 'c']],
  'your own steps, with no agent and no model': [() => ownSteps('At 8.'), 'At 8.', []],
};
function providerOf(says: string) { return { name: 'x', complete: () => Promise.resolve({ content: says, toolCalls: [], usage: { input: 1, output: 1 }, stopReason: 'stop' }) }; }

describe.each(Object.entries(kinds))('%s', (_, [build, answer, places]) => {
  it('is read as AgentFootprint reads it itself', async () => {
    const file = await saved(build(), question);
    const theirs = await readOuterRun(file as never);
    const ours = readRecording(file) as SavedRun;
    expect(ours).toMatchObject({ question, answer, ownWords: true, whole: true, failed: false, stoppedEarly: false });
    expect(theirs).toMatchObject({ status: 'completed', question, answer });
    expect(ours.flowchart).toMatchObject({ ...theirs!.chart, milliseconds: theirs!.durationMs, hasEnded: true });
    expect(ours.flowchart?.models?.map(({ at }) => at)).toEqual(places);
    expect(ours.flowchart?.models).toEqual(theirs!.models);
  });
  it('is judged like an agent', async () => {
    const { cases: [one] } = await evaluate({ cases: [{ id: 'a', question, expect: { says: ['at 8'] } }, { id: 'b', question: 'Which day?', expect: { says: ['Monday'] } }], runs: [await saved(build(), question), await saved(build(), question)] });
    // AgentFootprint checks the honesty of one agent, and not yet that of a whole flowchart.
    expect(one!).toMatchObject({ result: 'right', runs: [{ honesty: { standing: 'not-assessed', warns: false } }, { honesty: { standing: 'not-assessed', warns: false } }] });
  });
});

describe('the answers of the agents inside', () => {
  it('are never taken for that of the flowchart, when it fails or waits before the end', async () => {
    const fails = await read(inARow(agentThat('At 8.'), agentThat('', { replies: [] })));
    expect(fails).toMatchObject({ question, failed: true, flowchart: { hasEnded: false } });
    expect(fails).not.toHaveProperty('answer');
  });
  it('cannot be one answer when there are several ends, and a result that is no text is none', async () => {
    expect(readRecording(await saved(net({ a: agentThat('At 7.'), b: agentThat('At 8.') }), question))).toBe('the flowchart ended in several places at once, so it gave no one answer');
  });
  it('do not stop it from being cut short: then it did not do all of its work', async () => {
    const always = agentThat('', { maxIterations: 2, replies: [looks, looks, looks, looks] });
    expect(await read(inARow(always, callThat('At 8.')))).toMatchObject({ answer: 'At 8.', stoppedEarly: true });
  });
});

describe('what each of them did', () => {
  it('stays apart when two of them call a tool at the same time under the same number', async () => {
    const run = await read(sideBySide(agentThat('At 7.', { takes: 30 }), agentThat('At 8.', { takes: 1 })));
    const { events } = run.recording;
    expect(run.toolsUsed).toEqual(['look']);
    expect(workedCalls(events).map(({ returned }) => returned)).toEqual(['seen by At 8.', 'seen by At 7.']);
    expect(toolCalls(events).map(({ at, tool, end, reply }) => [at, tool, end, reply])).toEqual([['left', 'look', 'worked', 0], ['right', 'look', 'worked', 1]]);
    const steps = stepsOf(events).map(({ at, kind, milliseconds = -1 }) => [at, kind, milliseconds] as const);
    expect(steps.map(([at, kind]) => `${at} ${kind}`).sort()).toEqual(['left model', 'left model', 'left tool', 'right model', 'right model', 'right tool']);
    expect(steps.find(([at, kind]) => at === 'left' && kind === 'tool')![2]).toBeGreaterThan(steps.find(([at, kind]) => at === 'right' && kind === 'tool')![2]);
    expect(workersIn(run.recording).map(({ at }) => at).sort()).toEqual(['left', 'right']);
  });
  it('comes in the same order in every run, whoever was faster', async () => {
    const order = async (left: number, right: number) => inOrder((await read(sideBySide(agentThat('At 7.', { takes: left }), agentThat('At 8.', { takes: right })))).recording.events).map(({ type, at }) => `${type} ${at}`);
    const [one, other] = [await order(30, 1), await order(1, 30)];
    expect(one).toEqual(other);
    expect(one.length).toBeGreaterThan(20);
  });
});
it('a file with only the second half, after a person had answered, is not whole', async () => {
  const { Agent, askHuman, defineTool } = await import('agentfootprint');
  const { mock } = await import('agentfootprint/providers');
  const asks = Agent.create({ provider: mock({ thinkingMs: 0, chunkDelayMs: 0, replies: [looks, { content: 'At 8.' }] as never }), model: 'm' }).tool(defineTool({ name: 'look', description: 'd', inputSchema: { type: 'object', properties: {} }, execute: () => askHuman('May I?') })).build();
  const chart = inARow(asks as never, callThat('At 8.')) as never as { run(input: object): Promise<{ checkpoint: never }>; resume(from: never, answer: string): Promise<unknown> };
  const file = async (go: () => Promise<unknown>) => {
    const recorder = recordRun(chart as never);
    const out = await go();
    const envelope = JSON.parse(JSON.stringify(buildRecordingEnvelope(recorder, { run: { complete: true } }))) as unknown;
    recorder.stop();
    return [readRecording(envelope) as SavedRun, out] as const;
  };
  const [first, paused] = await file(() => chart.run({ message: question }));
  expect(first).toMatchObject({ question, failed: false, whole: true, flowchart: { hasEnded: false } });
  expect(first).not.toHaveProperty('answer');
  const [second] = await file(() => chart.resume((paused as { checkpoint: never }).checkpoint, 'yes'));
  expect(second).toMatchObject({ question, answer: 'At 8.', whole: false });
});

describe('a question that came later in a conversation', () => {
  const remembers = (store: InMemoryStore): Build => ({ adds: (agent) => agent.memory(defineMemory({ id: 'talk', type: MEMORY_TYPES.EPISODIC, strategy: { kind: MEMORY_STRATEGIES.WINDOW, size: 5 }, store } as never)) });
  const ask = async (chart: Parameters<typeof saved>[0], conversationId: string) => {
    const turn = await recorded(chart, () => chart.run({ message: question, identity: { conversationId } } as never));
    return turn.file;
  };
  const beforeOf = async (...files: readonly unknown[]) => readAll(files).runs.map(({ before }) => before);
  it('is noticed by what an agent inside remembers, and then it is not known what was asked before', async () => {
    const store = new InMemoryStore();
    const row = () => inARow(callThat('So.'), agentThat('At 8.', remembers(store)));
    const files = [await ask(row(), 'a'), await ask(row(), 'a'), await ask(row(), 'b')];
    expect(await beforeOf(...files)).toEqual([undefined, [undefined], undefined]);
    const { cases } = await evaluate({ cases: [{ id: 'a', question, expect: { says: ['at 8'] } }], runs: files });
    expect(cases[0]!.runs.map(({ result, because }) => [result, because])).toEqual([['right', 'earned'], ['not tested', 'turn-missing'], ['right', 'earned']]);
  });
  it('is not seen where agents of one run share a memory, or one goes round twice', async () => {
    const shared = remembers(new InMemoryStore());
    expect(await beforeOf(await ask(inARow(agentThat('So.', shared), agentThat('At 8.', shared)), 'a'))).toEqual([undefined]);
    expect(await beforeOf(await ask(twice(agentThat('', { ...remembers(new InMemoryStore()), replies: [looks, { content: 'So.' }, looks, { content: 'At 8.' }] })), 'a'))).toEqual([undefined]);
  });
});
it('right words are not tested when an agent inside was stopped before it was done', async () => {
  const always = () => inARow(agentThat('', { maxIterations: 2, replies: [looks, looks, looks, looks] }), callThat('At 8.'));
  const { cases } = await evaluate({ cases: [{ id: 'a', question, expect: { says: ['at 8'] } }], runs: [await saved(always(), question)] });
  expect(cases[0]).toMatchObject({ result: 'not tested', runs: [{ because: 'stopped-early', stoppedEarly: true }] });
});
