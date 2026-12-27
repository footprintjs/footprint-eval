import { describe, expect, it } from 'vitest';

import { cases, runsOf } from '../../examples/siteAgent.js';
import { findPatterns, patternsText } from './index.js';

/** One saved run, written by hand. Every inner list holds the tools that one reply of the model asked for. A `!` marks a call that failed. */
function run(id: string, question: string, replies: readonly (readonly string[])[], { crashed = false, complete = true } = {}) {
  let next = 0;
  const event = (type: string, payload: object = {}) => ({ type: `agentfootprint.${type}`, payload });
  const calls = replies.flatMap((tools) => [
    event('stream.llm_start'),
    ...tools.flatMap((tool) => {
      const toolCallId = String(next++);
      return [event('stream.tool_start', { toolCallId, toolName: tool.replace('!', '') }), event('stream.tool_end', { toolCallId, ...(tool.endsWith('!') && { error: true }) })];
    }),
  ]);
  const events = [event('agent.turn_start', { userPrompt: question }), ...calls, crashed ? event('error.fatal') : event('agent.turn_end', { finalContent: 'SECRET ANSWER' })];
  return { format: 'agentfootprint.recording.v1', run: { runId: id, complete, droppedEvents: 0 }, recording: { events, snapshot: {} } };
}
const waysOf = async (files: readonly unknown[]) => (await findPatterns(files)).ways.map(({ way, runs }) => [way, ...runs]);

describe('the way of a run', () => {
  it('is its tools in order, with a word at those that failed', async () => {
    expect(await waysOf([run('1', 'q', [['a'], ['b!'], ['b']])])).toEqual([['a, b (failed), b', '1']]);
    expect(await waysOf([run('1', 'q', [])])).toEqual([['no tool', '1']]);
  });
  it('counts tools that were asked for together as one step, in whatever order they come', async () => {
    expect(await waysOf([run('1', 'q', [['b', 'a']]), run('2', 'q', [['a', 'b']]), run('3', 'q', [['a'], ['b']])])).toEqual([['a + b', '1', '2'], ['a, b', '3']]);
  });
  it('cannot be faked by the name of a tool', async () => {
    expect(await waysOf([run('1', 'q', [['a, b']]), run('2', 'q', [['a'], ['b']]), run('3', 'q', [['a (failed)']])])).toEqual([['"a (failed)"', '3'], ['"a, b"', '1'], ['a, b', '2']]);
  });
});

describe('a run that left the usual way', () => {
  const [usual, other] = [[['a']], [['a'], ['b']]];
  it('is named when more than half of the runs with the same question went one way', async () => {
    const { unusual, questions } = await findPatterns([run('1', 'q', usual), run('2', 'q', usual), run('3', 'q', other, { crashed: true }), run('4', 'q', usual)]);
    expect(unusual).toEqual([{ run: '3', way: 'a, b', crashed: true, usual: 'a', wentUsual: 3, of: 4 }]);
    expect(questions).toEqual({ asked: 1, withUsualWay: 1 });
  });
  it('is not named when half of them went another way', async () => {
    expect(await findPatterns([run('1', 'q', usual), run('2', 'q', other)])).toMatchObject({ unusual: [], questions: { asked: 1, withUsualWay: 0 } });
  });
  it('is held only against runs with the same question', async () => {
    expect(await findPatterns([run('1', 'q', usual), run('2', 'q', usual), run('3', 'another', other)])).toMatchObject({ unusual: [], questions: { asked: 2, withUsualWay: 1 } });
  });
  it('does not exist when every question was asked once', async () => {
    expect(await findPatterns([run('1', 'q', usual), run('2', 'another', other)])).toMatchObject({ unusual: [], questions: { asked: 2, withUsualWay: 0 } });
  });
});

it('every tool is counted: runs, calls, failed calls, and runs that needed it more than once', async () => {
  const { tools } = await findPatterns([run('1', 'q', [['b'], ['a!'], ['a']]), run('2', 'q', [['a', 'a', 'a!']])]);
  expect(tools).toEqual([{ tool: 'a', runs: 2, calls: 5, failed: 2, repeatedIn: 2 }, { tool: 'b', runs: 1, calls: 1, failed: 0, repeatedIn: 0 }]);
});

it('the order of the files changes nothing', async () => {
  const files = [run('4', 'q', [['b']]), run('2', 'q', [['a']]), run('3', 'p', [['b']]), run('1', 'q', [['a']]), run('5', 'p', [['b']]), run('6', 'p', [['c']], { crashed: true }), run('7', 'p', [['c']], { complete: false }), run('0', 'p', [], { complete: false })];
  expect(await findPatterns([...files].reverse())).toEqual(await findPatterns(files));
});

describe('the text', () => {
  const files = [run('1', 'SECRET QUESTION', [['a']]), run('2', 'SECRET QUESTION', [['a']]), run('3', 'SECRET QUESTION', [['a'], ['a!']], { crashed: true }), run('4', 'once', [['a']]), run('5', 'once more', [['a']], { complete: false }), 'no recording'];
  it('says how far it reaches, and names what it left out', async () => {
    expect(patternsText(await findPatterns(files))).toBe(`4 runs, 2 ways
3 runs: a
1 run:  a, a (failed) [all crashed]

1 run went another way than usual for the same question. That can be right, and the usual way can be wrong.
- 3: a, a (failed) [crashed]. 2 of 3 runs with this question went: a
1 of 2 questions has no usual way: asked only once, or no way was taken by more than half of the runs.

Tools
- a: in 4 runs, 5 calls, 1 failed, more than once in 1 run

File 6 was not read: not a saved recording.
1 run set aside, because the recording was cut off: 5`);
  });
  it('names tools and ids, and never what was asked or answered', async () => {
    const found = await findPatterns(files);
    expect(patternsText(found) + JSON.stringify(found)).not.toContain('SECRET');
  });
  it('says so when there is nothing to look at', async () => expect(patternsText(await findPatterns([]))).toBe('No run to look at.'));
  it('never calls the usual way right', async () => expect(patternsText(await findPatterns([run('1', 'q', [['a']]), run('2', 'q', [['a']])]))).toContain('No run went another way than usual for the same question. The usual way can still be wrong.'));
  it('stops a long list, and says how much is missing', async () => {
    const lines = patternsText(await findPatterns(Array.from({ length: 23 }, (_, at) => run(String(at), String(at), [[`tool${String(at)}`]])))).split('\n');
    expect(lines.filter((line) => line.startsWith('1 run:'))).toHaveLength(20);
    expect(lines).toContain('and 3 more ways');
    expect(lines).toContain('and 3 more tools');
  });
  it('cannot be steered by the name of a tool', async () => expect(patternsText(await findPatterns([run('1', 'q', [['a\n99 runs: b']])]))).not.toMatch(/^99/m));
});

it('reads runs that AgentFootprint really made', async () => {
  const { runs, ways, tools } = await findPatterns(await runsOf('good'));
  expect([runs, ways.map(({ way }) => way), tools]).toEqual([cases.length, ['read_site'], [{ tool: 'read_site', runs: cases.length, calls: cases.length, failed: 0, repeatedIn: 0 }]]);
});
