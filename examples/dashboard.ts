/** Two versions of the agent, judged in several ways, as one page. Run it: npm run build, then npx tsx examples/dashboard.ts */
import { writeFileSync } from 'node:fs';

import { dashboardPage } from '../src/dashboard/index.js';
import { evaluate } from '../src/index.js';
import { cases, runsOf, type Version } from './siteAgent.js';
import { helpful, short, tone } from './strategies.js';

const judged = async (version: Version) => evaluate({ cases, runs: await runsOf(version), strategies: [short, helpful, tone] });

const page = dashboardPage({
  versions: [
    { name: 'Good', about: 'It reads every page.', evaluation: await judged('good') },
    { name: 'First page only', about: 'It reads the first page and claims it read everything.', evaluation: await judged('hides') },
  ],
});
writeFileSync('dashboard.html', page);
console.log('Open dashboard.html in your browser.');
