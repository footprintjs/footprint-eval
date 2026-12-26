/** Run it: npx tsx examples/compare.ts */
import { changesText, compareVersions, evaluate, evaluationText } from '../src/index.js';
import { cases, runsOf, type Version } from './siteAgent.js';

/** Five runs of every question. With three or fewer in both versions, every difference may be chance. */
const five = async (version: Version) => (await Promise.all(Array.from({ length: 5 }, () => runsOf(version)))).flat();
const before = await five('good');

for (const version of ['admits', 'hides'] as const) {
  const after = await five(version);
  console.log(`\n=== ${version}: judged alone\n${evaluationText(await evaluate({ cases, runs: after }))}`);
  console.log(`\n=== ${version}: compared with the good version\n${changesText(await compareVersions({ cases, before, after }))}`);
}
