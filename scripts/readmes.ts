/** Draws every flowchart into the README of its folder. Run it: npm run readmes */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { redrawn } from './drawing.js';
import { flowcharts } from './flowcharts.js';

for (const [folder, charts] of Object.entries(flowcharts)) {
  const path = join(import.meta.dirname, '..', 'src', folder, 'README.md');
  writeFileSync(path, redrawn(readFileSync(path, 'utf8'), charts));
}
