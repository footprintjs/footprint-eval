/** Conversations beside what the runs took, the release check and the page, on runs AgentFootprint really recorded: the same words after something else are another question everywhere. */
import { Agent, defineTool } from 'agentfootprint';
import { buildRecordingEnvelope, recordRun } from 'agentfootprint/observe';
import { mock } from 'agentfootprint/providers';
import { describe, expect, it } from 'vitest';

import { dataOf } from '../src/dashboard/data.js';
import { changesText, compareVersions, evaluate, evaluationText, mayRelease, type Case } from '../src/index.js';

const heat: Readonly<Record<string, number>> = { East: 38115, West: 72604, North: 41250 };
const read = defineTool({ name: 'read_site', description: 'd', inputSchema: { type: 'object', properties: { site: { type: 'string' } } }, execute: ({ site }: { site: string }) => ({ heat: heat[site] }) });
interface Message { readonly role: string; readonly content: string }
/** Reads the site it was asked about, in "And that one again?" the first one of the talk, as often as `looks` says. */
const agentOf = (looks: number) => {
  const respond = ({ messages }: { readonly messages: readonly Message[] }) => {
    const people = messages.filter(({ role }) => role === 'user').map(({ content }) => content);
    const site = Object.keys(heat).find((one) => (people.at(-1) === again ? people[0]! : people.at(-1)!).includes(one))!;
    const since = messages.slice(messages.map(({ role }) => role).lastIndexOf('user') + 1).filter(({ role }) => role === 'tool').length;
    return since < looks ? { content: '', toolCalls: [{ id: `c${String(messages.length)}`, name: 'read_site', args: { site } }] } : `It is at ${String(heat[site])}.`;
  };
  return Agent.create({ provider: mock({ thinkingMs: 0, chunkDelayMs: 0, respond } as never), model: 'scripted' }).system('Answer from the tools.').tool(read).build();
};
const [east, north, again] = ['How hot is East?', 'How hot is North?', 'And that one again?'];

/** One talk, saved turn by turn. */
async function talk(looks: number, ...questions: readonly string[]): Promise<readonly unknown[]> {
  const [agent, files] = [agentOf(looks), [] as unknown[]];
  for (const [at, message] of questions.entries()) {
    const recorder = recordRun(agent as never);
    await (at === 0 ? agent.run({ message }) : agent.followUp(message));
    files.push(JSON.parse(JSON.stringify(buildRecordingEnvelope(recorder, { run: { complete: true } }))));
    recorder.stop();
  }
  return files;
}
const five = async (looks: number, ...questions: readonly string[]) => (await Promise.all(Array.from({ length: 5 }, () => talk(looks, ...questions)))).flat();
/** Takes away what the file says about the turns before, as when an agent has shortened its conversation. */
const blind = (file: unknown): unknown => {
  const copy = JSON.parse(JSON.stringify(file)) as { recording: { snapshot: { sharedState: { history: Message[] } } } };
  const { history } = copy.recording.snapshot.sharedState;
  history.splice(0, history.findIndex(({ content }) => content === again));
  return copy;
};
const cases: readonly Case[] = [
  { id: 'after-east', question: again, after: [east], expect: { says: ['38115'] } },
  { id: 'after-north', question: again, after: [north], expect: { says: ['41250'] } },
];
const tools = ({ numbers }: Awaited<ReturnType<typeof compareVersions>>) => numbers!.find(({ what }) => what === 'toolCalls');

describe('what the runs of a conversation took', () => {
  it('counts only the runs that ask one of your questions, after what it was asked after', async () => {
    const runs = [...(await talk(1, east, again)), ...(await talk(4, north, again))];
    const only = await evaluate({ cases: cases.slice(0, 1), runs, numbers: true });
    expect([only.numbers!.toolCalls, only.numbers!.runs.map(({ question, after }) => [question, after])]).toEqual([1, [[again, [east]]]]);
    expect((await evaluate({ cases, runs, numbers: true })).numbers!.toolCalls).toBe(2.5);
  });
  it('is compared question by question, so other talks do not look like another version', async () => {
    const [old, late] = [[...(await five(1, east, again)), ...(await five(3, north, again))], [...(await five(3, east, again)), ...(await five(3, north, again))]];
    const changes = await compareVersions({ cases, before: old, after: late, numbers: true });
    expect(tools(changes)).toMatchObject({ before: 2, after: 3, change: 'more', questions: { thisWay: 1, of: 2 } });
    expect(tools(await compareVersions({ cases, before: await five(1, east, again), after: await five(3, north, again), numbers: true }))).toEqual({ what: 'toolCalls', change: 'not known' });
    const { rows } = dataOf({ versions: [{ name: 'old', evaluation: changes.before }, { name: 'new', evaluation: changes.after }] }).numbers!;
    expect(rows[1]!.cells.map(({ word }) => word)).toContain('more tool calls');
  });
  it('is compared with nothing while nobody knows what was asked before, and the version does not go out', async () => {
    // The other talk shows that the agent does not say the same to everything.
    const [old, late, other] = [await five(1, east, again), await five(1, east, again), await talk(1, north)];
    const sure = await compareVersions({ cases: cases.slice(0, 1), before: [...old, ...other], after: [...late, ...other], numbers: true });
    expect([tools(sure)?.change, (await mayRelease(sure)).isOk]).toEqual(['same', true]);
    const unsure = await compareVersions({ cases: cases.slice(0, 1), before: [...old, ...other], after: [...late.filter((_, at) => at % 2 === 1).map(blind), ...other], numbers: true });
    expect(tools(unsure)).toEqual({ what: 'toolCalls', change: 'not known' });
    expect(changesText(unsure)).not.toContain('Clearly different');
    expect(evaluationText(unsure.after)).toContain('In 5 runs it is not known what was asked before, so this is not compared with another version');
    const { isOk, why } = await mayRelease(unsure, { columns: ['honesty'] });
    expect([isOk, why.join(' ')]).toEqual([false, expect.stringMatching(/after-east.*it is not known what was asked in turn 1/)]);
  });
});
