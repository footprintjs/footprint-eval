/** Writes the README of every folder, and the table of folders in the guide. Run it: npm run readmes */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { flowcharts } from './flowcharts.js';
import { foldersIn } from './folders.js';
import { readmeOf, withTable } from './readme.js';

const home = join(import.meta.dirname, '..');
const folders = foldersIn(join(home, 'src'));
for (const folder of folders) writeFileSync(join(home, 'src', folder.name, 'README.md'), readmeOf(folder, folders, flowcharts[folder.name]));
const guide = join(home, 'README.md');
writeFileSync(guide, withTable(readFileSync(guide, 'utf8'), folders));
