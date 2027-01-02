/** Real flowcharts of every kind that AgentFootprint builds, with pretended models. */
import { Agent, Conditional, LLMCall, Loop, Parallel, Sequence, defineTool, flowchartAsRunner, graph, workflow } from 'agentfootprint';
import { mock } from 'agentfootprint/providers';
import { flowChart } from 'footprintjs';

interface Runner { run(input: { message: string }): Promise<unknown> }
/** Built from pieces whose types differ between the builders, so they go in as what they are: something that runs. */
type Any = never;

export const looks = { toolCalls: [{ id: 'call-0', name: 'look', args: {} }] };
export interface Build {
  readonly model?: string;
  readonly system?: string;
  readonly tool?: string;
  readonly maxIterations?: number;
  readonly temperature?: number;
  /** How long the tool takes, in milliseconds. */
  readonly takes?: number;
  readonly replies?: readonly object[];
  /** What else the agent gets, such as a memory. */
  readonly adds?: (agent: ReturnType<typeof Agent.create>) => unknown;
}
const counted = (reply: object): object => ({ usage: { input: 10, output: 5 }, ...reply });
/** An agent that looks something up once and then says its words. */
export const agentThat = (says: string, { model = 'm', system = 'Be short.', tool = 'Looks', takes = 0, replies = [looks, { content: says }], adds, ...options }: Build = {}): Any => {
  const agent = Agent.create({ provider: mock({ thinkingMs: 0, chunkDelayMs: 0, replies: replies.map(counted) as never }), model, ...options } as never).system(system);
  adds?.(agent);
  return agent.tool(defineTool({ name: 'look', description: tool, inputSchema: { type: 'object', properties: {} }, execute: () => new Promise((done) => { setTimeout(() => done(`seen by ${says}`), takes); }) })).build() as never;
};
export const callThat = (says: string, model = 'm'): Any => LLMCall.create({ provider: mock({ thinkingMs: 0, chunkDelayMs: 0, replies: [counted({ content: says }), counted({ content: says })] as never }), model }).system('Say it.').build() as never;

interface State { message: string; answer: string }
/** Your own steps, with no agent and no model in them. */
export const ownSteps = (answer: string, version = '1.0.0'): Runner =>
  flowchartAsRunner({ id: 'shop', name: 'Shop lookup', version, flowchart: flowChart<State>('Answer', (scope) => { scope.answer = answer; }, 'answer').build(), answer: (state: State) => state.answer } as never) as never;
export const inARow = (...steps: readonly Any[]): Runner => steps.reduce((chart, step, at) => chart.step(String(at + 1), step) as never, Sequence.create({ id: 'row', name: 'Row' }) as never as { step(id: string, one: Any): never; build(): Any }).build();
export const sideBySide = (left: Any, right: Any, joinedBy?: Any): Runner => {
  const both = Parallel.create({ id: 'both', name: 'Both' }).branch('left', left).branch('right', right);
  return (joinedBy ? both.mergeWithLLM(joinedBy) : both.mergeWithFn(({ left: one, right: other }) => `${one!} and ${other!}`)).build() as never;
};
export const twice = (one: Any): Runner => Loop.create({ id: 'again' }).repeat(one).times(2).build() as never;
export const either = (isFirst: boolean, one: Any, other: Any): Runner => Conditional.create({ id: 'either' }).when('one', () => isFirst, one).otherwise('other', other).build() as never;
export const net = (nodes: Readonly<Record<string, Any>>, ...edges: readonly (readonly [string, string])[]): Runner =>
  graph({ nodes: Object.entries(nodes).map(([id, runner]) => ({ id, runner, ...(edges.filter(([, to]) => to === id).length > 1 && { join: (upstream: object) => Object.values(upstream).join(' ') }) })), edges: edges.map(([from, to]) => ({ from, to })) } as never) as never;
export const flow = (...steps: readonly Any[]): Runner => workflow(...(steps as never as [never])) as never;
