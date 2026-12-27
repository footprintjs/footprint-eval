/** Agents behind AgentFootprint's own connections to Claude and Gemini. Only the network is replaced, and the test says before which call the model thinks. */
import { Agent, defineTool } from 'agentfootprint';
import { anthropic, gemini } from 'agentfootprint/providers';

import { saved } from '../../examples/saved.js';
import { inputSchema } from './agents.js';

type Builder = ReturnType<typeof Agent.create>;
export interface Connection {
  readonly model: string;
  /** What the model does, call by call: the name of a tool, or else its words. */
  readonly does?: readonly string[];
  readonly gemini?: boolean;
  readonly connect?: object;
  readonly options?: object;
  readonly more?: (agent: Builder) => Builder;
}

/** No two thoughts and no two calls are alike, like with a real model. */
let count = 0;
const next = (name: string): string => `${name}_${String(++count)}`;
const tools = ['find', 'look'];

function claude(thinks: readonly boolean[], does: readonly string[], connect: object): object {
  let at = 0;
  let before = 0;
  const create = (asked: { model: string }) => {
    const [does_, thinks_] = [does[at]!, thinks[at++]];
    const isTool = tools.includes(does_);
    const thought = thinks_ ? [{ type: 'thinking', thinking: '', signature: next('signature') }] : [];
    const part = isTool ? { type: 'tool_use', id: next('toolu'), name: does_, input: {} } : { type: 'text', text: does_ };
    // An old thought is sent along with the next call, so it costs there too.
    const usage = { input_tokens: 9 + before, output_tokens: thinks_ ? 50 : 5 };
    before += usage.output_tokens;
    return Promise.resolve({ id: next('msg'), type: 'message', role: 'assistant', model: asked.model, content: [...thought, part], stop_reason: isTool ? 'tool_use' : 'end_turn', usage });
  };
  return anthropic({ _client: { messages: { create } }, ...connect } as never);
}

function google(thinks: readonly boolean[], does: readonly string[]): object {
  let at = 0;
  const generateContent = () => {
    const [does_, thinks_] = [does[at]!, thinks[at++]];
    const part = { ...(tools.includes(does_) ? { functionCall: { name: does_, args: {} } } : { text: does_ }), ...(thinks_ && { thoughtSignature: next('signature') }) };
    return Promise.resolve({ candidates: [{ content: { parts: [part] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 9, candidatesTokenCount: 5 } });
  };
  return gemini({ _client: { models: { generateContent } } } as never);
}

/** One recorded run. The tool `look` returns the heat, and the last words name it. */
export function thinker(connection: Connection, thinks: readonly boolean[], heat: number): Promise<unknown> {
  const { model, does = [...tools, 'It is HEAT'], connect = {}, options = {}, more = (agent) => agent } = connection;
  const script = does.map((words) => words.replace('HEAT', String(heat)));
  // Without `stream` the agent asks for whole answers, which are simpler to write down.
  const provider = { ...(connection.gemini ? google(thinks, script) : claude(thinks, script, connect)), stream: undefined };
  const results = [{ id: 'East' }, { heat }];
  let agent = Agent.create({ provider: provider as never, model, ...options });
  tools.forEach((name, i) => (agent = agent.tool(defineTool({ name, description: 'd', inputSchema, execute: () => results[i] } as never))));
  return saved(more(agent).build(), 'How hot?');
}
