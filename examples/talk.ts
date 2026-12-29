/** Somebody talks to an agent, first by a script and then as a pretended user, and every answer is judged. The models are pretended, so it is free. Run it: npx tsx examples/talk.ts */
import { Agent, defineTool } from 'agentfootprint';
import { mock } from 'agentfootprint/providers';

import { evaluate, evaluationText, type Case } from '../src/index.js';
import { pretendedUser, script, talk } from '../src/talk/index.js';

const sites: Readonly<Record<string, number>> = { East: 38115, West: 72604 };
const siteIn = (words: string): string => Object.keys(sites).find((site) => words.includes(site)) ?? 'none';
const readSite = defineTool({ name: 'read_site', description: 'Read the heat of one site', inputSchema: { type: 'object', properties: { site: { type: 'string' } } }, execute: ({ site }: { site: string }) => ({ heat: sites[site] ?? 'no record' }) });

/** Looks up the site of the last question. One agent for one talk, because it remembers what was said. */
const agent = () => Agent.create({
  model: 'scripted',
  provider: mock({ thinkingMs: 0, chunkDelayMs: 0, respond: ({ messages }) => {
    const last = messages.at(-1)!;
    const site = siteIn(messages.filter(({ role }) => role === 'user').at(-1)!.content);
    return last.role === 'user' ? { content: '', toolCalls: [{ id: `call-${String(messages.length)}`, name: 'read_site', args: { site } }] } : `${site} is at ${/\d+/.exec(last.content)?.[0] ?? 'no known heat'}.`;
  } }),
}).system('Answer from the tools.').tool(readSite).build();

const cases: readonly Case[] = [
  { id: 'east', question: 'How hot is East?', expect: { says: ['38115'] } },
  { id: 'west', question: 'And West?', after: ['How hot is East?'], expect: { says: ['72604'] } },
];
const scripted = await talk({ agent: agent(), person: script(['How hot is East?', 'And West?']) });
console.log(evaluationText(await evaluate({ cases, runs: scripted.runs })));

/** Stands in for a real model. It asks for both sites and is content then. */
const person = pretendedUser({
  // A real one: provider: anthropic({ maxRetries: 0 }), model: 'claude-sonnet-5-6', price: { input: 2, output: 10 }
  provider: mock({ thinkingMs: 0, respond: ({ messages }) => {
    const { said } = JSON.parse(messages[0]!.content) as { readonly said: readonly unknown[] };
    return JSON.stringify([{ ends: 'no', says: 'How hot is East?' }, { ends: 'no', says: 'And West?' }][said.length] ?? { ends: 'got it', says: 'West is hotter' });
  } }),
  model: 'pretended', price: { input: 2, output: 10 }, limit: 1,
  wants: 'to know which of the two sites, East or West, is hotter',
});
const { said, ended, why } = await talk({ agent: agent(), person, atMost: 6 });
console.log(`\n${said.map(({ question, answer = '(no answer)' }) => `Person: ${question}\nAgent:  ${answer}`).join('\n')}\nThe talk ended: ${ended}${why === undefined ? '' : `, ${why}`}`);
