/** Asks two versions the same questions, five times each, and compares them: one agent with two rules for choosing a note. The model is a pretended one, so it is free. Run it: npx tsx examples/run.ts */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { changesText, compareVersions } from '../src/index.js';
import { runCases } from '../src/run/index.js';
import { buildAgent, newest, sameWords } from './noteAgent.js';

// Questions from your own work, and the right answers as far as you know them.
const cases = [
  { id: 'sent', question: 'When was refund A-1042 sent?', expect: { says: ['24 December'] } },
  { id: 'bank', question: 'Until when is the bank closed?', expect: { says: ['2 January'] } },
  { id: 'parking', question: 'When does parking open?', expect: { says: ['at 8'] } },
];

// Yours can be any folder that is only for these runs, such as 'runs'.
const savedIn = await mkdtemp(join(tmpdir(), 'footprint-eval-example-'));
const { runs } = await runCases({
  cases,
  versions: { old: () => buildAgent(newest), mine: () => buildAgent(sameWords) },
  times: 5,
  atMost: 30,
  savedIn,
});

console.log(`\n${changesText(await compareVersions({ cases, before: runs.old, after: runs.mine }))}`);
await rm(savedIn, { recursive: true });
