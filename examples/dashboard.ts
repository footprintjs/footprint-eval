/** Two versions of the agent, judged in several ways, as one page on this computer. Run it: npm run build, then npx tsx examples/dashboard.ts */
import { serveDashboard } from '../src/dashboard/index.js';
import { evaluate } from '../src/index.js';
import { cases, runsOf, type Version } from './siteAgent.js';
import { helpful, short, tone } from './strategies.js';

const judged = async (version: Version) => evaluate({ cases, runs: await runsOf(version), strategies: [short, helpful, tone], numbers: true });

const board = await serveDashboard({
  versions: [
    { name: 'Good', about: 'It reads every page.', evaluation: await judged('good') },
    { name: 'First page only', about: 'It reads the first page and claims it read everything.', evaluation: await judged('hides') },
  ],
});
console.log(`Open ${board.url} in your browser. Press Ctrl and C here to end it.`);
