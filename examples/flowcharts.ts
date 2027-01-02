/** Two whole flowcharts instead of two agents: one that answers straight away, and one in which a second agent checks the draft. First compared, then with two models each in one table. The models are pretended ones, so it is free. Run it: npx tsx examples/flowcharts.ts (AgentFootprint 22.6.0 or later) */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { workflow } from 'agentfootprint';

import { changesText, compareMany, compareVersions, tableText } from '../src/index.js';
import { runCases } from '../src/run/index.js';
import { buildAgent, sameWords } from './noteAgent.js';

const cases = [
  { id: 'sent', question: 'When was refund A-1042 sent?', expect: { says: ['24 December'] } },
  { id: 'bank', question: 'Until when is the bank closed?', expect: { says: ['2 January'] } },
  { id: 'parking', question: 'When does parking open?', expect: { says: ['at 8'] } },
];

// Without TypeScript's `exactOptionalPropertyTypes`, an agent fits as it is.
const agent = (model: 'small' | 'large') => buildAgent(sameWords, model) as unknown as Parameters<typeof workflow>[0];
/** One agent writes the answer. */
const alone = (model: 'small' | 'large') => () => workflow(agent(model));
/** The second one gets what the first one wrote, and looks it up again. What it says goes out. */
const checked = (model: 'small' | 'large') => () => workflow(agent(model), agent('large'));

const savedIn = await mkdtemp(join(tmpdir(), 'footprint-eval-example-'));
const { runs } = await runCases({
  cases,
  versions: { 'small, alone': alone('small'), 'small, checked': checked('small'), 'large, alone': alone('large'), 'large, checked': checked('large') },
  times: 6,
  atMost: 72,
  savedIn,
});

console.log(`\n${changesText(await compareVersions({ cases, before: runs['small, alone'], after: runs['small, checked'] }))}`);
console.log(`\n${tableText(await compareMany({ cases, versions: runs }))}`);
await rm(savedIn, { recursive: true });
