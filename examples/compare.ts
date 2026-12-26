/** Run it: npx tsx examples/compare.ts */
import { changesText, compareVersions, evaluate, evaluationText } from '../src/index.js';
import { cases, runsOf } from './siteAgent.js';

const before = [...(await runsOf('good')), ...(await runsOf('good'))];

for (const version of ['admits', 'hides'] as const) {
  const after = await runsOf(version);
  console.log(`\n=== ${version}: judged alone\n${evaluationText(await evaluate({ cases, runs: after }))}`);
  console.log(`\n=== ${version}: compared with the good version\n${changesText(await compareVersions({ cases, before, after }))}`);
}
