/** What two versions of an agent take: time, calls, tokens and dollars. The second one asks its tool twice. The model is a pretended one, so it is free. Run it: npx tsx examples/numbers.ts */
import { Agent, defineTool } from 'agentfootprint';
import { mock } from 'agentfootprint/providers';

import { changesText, compareVersions } from '../src/index.js';
import { saved } from './saved.js';

const heat: Readonly<Record<string, string>> = { North: '41250', South: '67890', East: '38115' };
const questionOf = (site: string): string => `How hot is ${site}?`;
const cases = Object.entries(heat).map(([site, value]) => ({ id: site.toLowerCase(), question: questionOf(site), expect: { says: [value], uses: ['read_site'] } }));

const readSite = defineTool({ name: 'read_site', description: 'Read the heat of one site', inputSchema: { type: 'object', properties: { site: { type: 'string' } } }, execute: ({ site }: { site: string }) => ({ heat: heat[site] }) });
const usage = { input: 400, output: 30 };

/** Asks the agent about one site and saves the run. `looks` is how often it asks its tool before it answers. */
async function runOf(site: string, looks: number): Promise<unknown> {
  const call = (at: number) => ({ toolCalls: [{ id: `call-${String(at)}`, name: 'read_site', args: { site } }], usage });
  const provider = mock({ thinkingMs: 0, chunkDelayMs: 0, replies: [...Array.from({ length: looks }, (_, at) => call(at)), { content: `${site} is at ${heat[site]!}.`, usage }] });
  return saved(Agent.create({ provider, model: 'scripted' }).system('Answer from the tool.').tool(readSite).build(), questionOf(site));
}

// Both versions take turns, so that a slow minute of this computer hits both alike.
const [before, after]: [unknown[], unknown[]] = [[], []];
for (let round = 0; round < 5; round++) {
  for (const site of Object.keys(heat)) {
    before.push(await runOf(site, 1));
    after.push(await runOf(site, 2));
  }
}

// Dollars per million tokens. Look them up for your model.
console.log(changesText(await compareVersions({ cases, before, after, numbers: { price: { scripted: { input: 2, output: 10 } } } })));
