/** Writes the README of a folder out of what its code says. */
import type { RunnableFlowChart } from 'footprintjs';

import { drawn } from './drawing.js';
import { firstSentence } from './exports.js';
import type { Folder, Part } from './folders.js';

const note = '<!-- Made from the code by `npm run readmes`. Change the code, and not this file. -->';
const link = (name: string): string => `[\`${name}\`](../${name})`;
const line = ({ name, says, file }: Part): string => `- ${name === file ? `**[${file}](${file})**` : `**\`${name}\`** ([${file}](${file}))`}: ${firstSentence(says)}`;
/** Types are named and not explained, because the editor shows them where they are used. */
function section(title: string, parts: readonly Part[]): readonly string[] {
  const [works, types] = [parts.filter(({ isType }) => !isType), parts.filter(({ isType }) => isType)];
  return parts.length === 0 ? [] : [`## ${title}`, ...(works.length > 0 ? [works.map(line).join('\n')] : []), ...(types.length > 0 ? [`Types: ${types.map(({ name, file }) => `[\`${name}\`](${file})`).join(', ')}`] : [])];
}

/** One README: what the folder is for, its flowcharts if it has any, what it offers, and what works inside. */
export function readmeOf(folder: Folder, all: readonly Folder[], charts: Readonly<Record<string, RunnableFlowChart>> = {}): string {
  const usedBy = all.filter(({ uses }) => uses.includes(folder.name)).map(({ name }) => name);
  const chartsOf = Object.entries(charts);
  return `${[
    note,
    `# ${folder.name}`,
    folder.says,
    `${folder.uses.length > 0 ? `Uses ${folder.uses.map(link).join(', ')}.` : 'Uses no other folder.'}${usedBy.length > 0 ? ` Used by ${usedBy.map(link).join(', ')}.` : ''}`,
    ...(chartsOf.length > 0 ? ['## Its steps', ...chartsOf.map(([title, chart]) => drawn(title, chart))] : []),
    ...section('What it offers', folder.offers),
    ...section('What works inside', folder.inside),
  ].join('\n\n')}\n`;
}

const [start, end] = ['<!-- Folders: made from the code by `npm run readmes`. -->', '<!-- Until here. -->'];
/** The guide with its table of folders made anew. */
export function withTable(guide: string, all: readonly Folder[]): string {
  const table = ['| Folder | One job |', '|---|---|', ...all.map(({ name, says }) => `| [\`${name}\`](src/${name}) | ${firstSentence(says)} |`)].join('\n');
  const [from, to] = [guide.indexOf(start), guide.indexOf(end)];
  if (from < 0 || to < from) throw new Error('the guide has lost the place for its table of folders');
  return `${guide.slice(0, from)}${start}\n\n${table}\n\n${guide.slice(to)}`;
}
