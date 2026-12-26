/**
 * A small agent in three versions, with a scripted model: free, offline, the same every time.
 * `good` reads every page. `admits` reads the first page only and says so. `hides` does the same and claims it read everything.
 */
import { Agent, coverage, defineTool } from 'agentfootprint';
import { mock } from 'agentfootprint/providers';

import type { Case } from '../src/index.js';
import { saved } from './saved.js';

export type Version = 'good' | 'admits' | 'hides';
const sites: Readonly<Record<string, number>> = { North: 41250, South: 67890, East: 38115, West: 72604 };
const firstPage = ['North', 'South'];
const ask = (site: string): string => `How hot is ${site}?`;

export const cases: readonly Case[] = [
  ...Object.entries(sites).map(([site, heat]) => ({ id: site.toLowerCase(), question: ask(site), expect: { says: [site, String(heat)], uses: ['read_site'] } })),
  { id: 'moon', question: ask('Moon'), expect: { says: ['no record'], uses: ['read_site'] } },
];

/** Asks one version about one site and returns the saved run, the way `persistRecording` writes it. */
async function record(version: Version, site: string): Promise<unknown> {
  const pages = version === 'good' ? Object.keys(sites) : firstPage;
  const rows = pages.includes(site) ? [{ site, heat: sites[site] }] : [];
  const readSite = defineTool({
    name: 'read_site',
    description: 'Read the heat of one site',
    inputSchema: { type: 'object', properties: { site: { type: 'string' } } },
    execute: () =>
      version === 'admits'
        ? coverage({ rows }, { checked: ['site page 1'], notChecked: [{ what: 'site page 2', why: 'page limit' }] })
        : coverage({ rows }, { checked: ['all site pages'] }),
  });
  const answer = rows.length > 0 ? `${site} is at ${String(sites[site])}.` : `There is no record for ${site}.`;
  const provider = mock({
    thinkingMs: 0,
    chunkDelayMs: 0,
    replies: [{ toolCalls: [{ id: 'call-1', name: 'read_site', args: { site } }] }, { content: answer }, { content: answer }, { content: answer }],
  });
  const agent = Agent.create({ provider, model: 'scripted' }).system('Answer from the tools.').tool(readSite).build();
  return saved(agent, ask(site));
}

export async function runsOf(version: Version): Promise<readonly unknown[]> {
  const runs = [];
  for (const site of [...Object.keys(sites), 'Moon']) runs.push(await record(version, site));
  return runs;
}
