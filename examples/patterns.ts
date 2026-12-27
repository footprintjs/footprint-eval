/** Run it: npx tsx examples/patterns.ts */
import { Agent, defineTool } from 'agentfootprint';
import { mock } from 'agentfootprint/providers';

import { findPatterns, patternsText } from '../src/patterns/index.js';
import { saved } from './saved.js';

const inputSchema = { type: 'object', properties: {} };
const tool = (name: string) => defineTool({ name, description: name, inputSchema, execute: () => 'found' });

/** One run of a scripted agent that calls these tools, one after the other. */
async function run(id: string, question: string, tools: readonly string[]): Promise<unknown> {
  const replies = [...tools.map((name, at) => ({ toolCalls: [{ id: `call-${String(at)}`, name, args: {} }] })), { content: 'Done.' }];
  const agent = Agent.create({ provider: mock({ thinkingMs: 0, chunkDelayMs: 0, replies }), model: 'scripted' }).system('Use the tools.').tool(tool('find_order')).tool(tool('find_person')).build();
  const file = await saved(agent, question) as { readonly run: object };
  // A name that a person can read, in place of the one AgentFootprint gives.
  return { ...file, run: { ...file.run, runId: id } };
}

const [where, when] = ['Where is my order?', 'When does it arrive?'];
const runs = [
  await run('run-1', where, ['find_order']), await run('run-2', where, ['find_order']), await run('run-3', where, ['find_order']), await run('run-4', where, ['find_order', 'find_order']),
  await run('run-5', when, ['find_order']), await run('run-6', when, ['find_order']), await run('run-7', when, ['find_order', 'find_person']), await run('run-8', when, ['find_order']),
];
console.log(patternsText(await findPatterns(runs)));
