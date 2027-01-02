/** Two models times two rules for choosing a note: four versions of one agent in one table. The models are pretended ones, so it is free. Run it: npx tsx examples/table.ts */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { compareMany, tableText } from '../src/index.js';
import { runCases } from '../src/run/index.js';
import { buildAgent, newest, sameWords } from './noteAgent.js';

const cases = [
  { id: 'sent', question: 'When was refund A-1042 sent?', expect: { says: ['24 December'] } },
  { id: 'bank', question: 'Until when is the bank closed?', expect: { says: ['2 January'] } },
  { id: 'parking', question: 'When does parking open?', expect: { says: ['at 8'] } },
];

const savedIn = await mkdtemp(join(tmpdir(), 'footprint-eval-example-'));
const { runs } = await runCases({
  cases,
  versions: {
    'small, old rule': () => buildAgent(newest, 'small'),
    'small, new rule': () => buildAgent(sameWords, 'small'),
    'large, old rule': () => buildAgent(newest, 'large'),
    'large, new rule': () => buildAgent(sameWords, 'large'),
  },
  times: 6,
  atMost: 72,
  savedIn,
});

console.log(`\n${tableText(await compareMany({ cases, versions: runs }))}`);
await rm(savedIn, { recursive: true });
