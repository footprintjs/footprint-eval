/** Small agents that really run, without a model. */
import { Agent, defineTool } from 'agentfootprint';
import { mock } from 'agentfootprint/providers';

import { saved } from '../../examples/saved.js';

export type Execute = () => unknown;
export interface Scene {
  /** Tools by name, each called once in this order. */
  readonly tools?: Readonly<Record<string, Execute>>;
  readonly answer?: string;
  readonly system?: string;
  readonly options?: object;
}

export const inputSchema = { type: 'object', properties: {} };
export function agentOf({ tools = {}, answer = 'It is 41250.', system = 'Copy the number.', options = {} }: Scene) {
  const calls = Object.keys(tools).map((name) => ({ content: '', toolCalls: [{ id: `call-${name}`, name, args: {} }] }));
  let agent = Agent.create({ provider: mock({ thinkingMs: 0, chunkDelayMs: 0, replies: [...calls, { content: answer }] as never }), model: 's', ...options }).system(system);
  for (const [name, execute] of Object.entries(tools)) agent = agent.tool(defineTool({ name, description: 'd', inputSchema, execute } as never));
  return agent.build();
}
export const record = (scene: Scene, question = 'How hot?'): Promise<unknown> => saved(agentOf(scene), question);
