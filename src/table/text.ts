import { mayBeChance } from '../chance/index.js';
import type { Tally } from '../change/index.js';
import { countOf, leftOut, linesOf, mixUpRemarks, sameSetUpLines } from '../report/index.js';
import type { Table, TableCell } from './types.js';

/** What the last row is called. */
const always = 'right every time';

const judgedIn = ({ right, wrong }: Tally): number => right + wrong;

/** How many runs were right, and in a word what that is against the version that all are compared with. */
export function cellText({ runs, change, mayBeChance: lucky }: TableCell): string {
  const counts = [...(judgedIn(runs) > 0 ? [`${String(runs.right)} of ${String(judgedIn(runs))}`] : []), ...(runs.notTested > 0 ? [`${String(runs.notTested)} not tested`] : [])];
  const word = change === 'broke' || change === 'fixed' ? [`${change}${lucky ? ', may be chance' : ''}`] : [];
  return `${counts.length === 0 ? 'no run' : counts.join(', ')}${word.map((one) => ` ${one}`).join('')}`;
}

/** Could any question show a difference here, if it had gone from never right to always right? */
function canTell({ cases, against, comparisons }: Table): boolean {
  return cases.some(({ cells }) => {
    const before = judgedIn(cells.find(({ version }) => version === against)!.runs);
    return cells.some(({ version, runs }) => version !== against && !mayBeChance({ right: 0, wrong: before }, { right: judgedIn(runs), wrong: 0 }, comparisons));
  });
}

/** Puts the columns under each other. A name is made harmless before it is measured. */
function aligned(table: readonly (readonly string[])[]): readonly string[] {
  const rows = table.map((row) => row.map((cell) => linesOf([cell])));
  const widths = rows[0]!.map((_, at) => Math.max(...rows.map((row) => row[at]!.length)));
  return rows.map((row) => row.map((cell, at) => cell.padEnd(widths[at]!)).join('   ').trimEnd());
}

/** The table as plain text, with what has to be known to read it, and everything that stands in the way of trusting it. */
export function tableText(table: Table): string {
  const { against, versions, cases, comparisons, runsNeeded, sameSetUps } = table;
  const rows = [
    ['', ...versions.map(({ name }) => name)],
    ...cases.map(({ id, cells }) => [id, ...cells.map(cellText)]),
    [always, ...versions.map(({ right }) => `${String(right)} of ${String(cases.length)}`)],
  ];
  return linesOf([
    `${countOf(cases.length, 'question')}, ${countOf(versions.length, 'version')}. How many runs were right:`,
    ...aligned(rows),
    `"fixed" and "broke" are against "${against}". ${comparisons === 1 ? 'Luck alone makes such a difference less than once in 20 times' : `All ${String(comparisons)} comparisons share one time in 20: luck alone makes even one such difference in the whole table less often than that`}, except where "may be chance" stands.`,
    `"${always}" counts the questions of which every run was right. The more runs, the harder that is, and it is not checked for luck.`,
    ...(canTell(table) ? [] : [`Nothing here can be told from luck. That takes at least ${countOf(runsNeeded, 'run')} of every question in every version.`]),
    ...versions.flatMap(({ name, mixUps }) => mixUpRemarks(mixUps).map((line) => `"${name}": ${line}`)),
    ...sameSetUps.flatMap(({ versions: [one, other], ...same }) => sameSetUpLines(same).map((line) => `"${one}" and "${other}": ${line}`)),
    ...versions.flatMap((one) => leftOut(one, `"${one.name}"`)),
  ]);
}
