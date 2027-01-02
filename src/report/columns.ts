import type { CaseChange, ColumnTally } from '../compare/index.js';
import type { CaseResult, Verdicts } from '../judge/index.js';
import { builtIn, type Cell } from '../strategy/index.js';
import type { WithOwnNumbers } from '../ownNumbers/index.js';
import { countOf } from './lines.js';
import { ownNumberText } from './ownNumbers.js';

const isOwn = (column: string): boolean => !builtIn.includes(column);
/** An AI judge can write a page. The report shows its beginning, and the evaluation keeps all of it. */
const start = (why: string): string => (why.length > 200 ? `${why.slice(0, 199)}…` : why);

/** Runs that cannot be told are never part of "1 of 5". They stand beside it, or their silence would look like praise. */
const unsure = (count: number, word = 'cannot tell'): string => (count > 0 ? ` and ${String(count)} ${word}` : '');

/** What the strategies you brought object to in one case, each with its first reason. */
export function objections({ runs }: CaseResult): readonly string[] {
  const own = (runs[0]?.cells ?? []).map(({ column }) => column).filter(isOwn);
  return own.flatMap((name) => {
    const said = (wanted: string) => runs.flatMap(({ cells }) => cells.filter(({ column, verdict }) => column === name && verdict === wanted));
    const [bad, open] = [said('bad'), said('cannot tell').length];
    return bad.length > 0 ? [`${name}: bad in ${String(bad.length)} of ${String(runs.length - open)}${unsure(open)}, ${start(bad[0]!.why)}`] : [];
  });
}

/** What a column knows and does not count, and in how many runs. An old verdict must not vanish in silence. */
function notCounted(cells: readonly Cell[]): readonly string[] {
  const all = cells.flatMap(({ notCounted: some = [] }) => some);
  return [...new Set(all)].map((what) => `In ${countOf(all.filter((one) => one === what).length, 'run')} ${what}, and that does not count`);
}

/** One line for every strategy you brought. A strategy that broke down says so, because its silence would look like praise. */
export function columnLines({ columns, cases, ownNumbers = [] }: Pick<Verdicts, 'columns' | 'cases'> & WithOwnNumbers, whose = ''): readonly string[] {
  return columns.filter(({ name }) => isOwn(name)).map(({ name, counts, failed, sameEveryTime }) => {
    const own = cases.flatMap(({ runs }) => runs.flatMap(({ cells }) => cells)).filter(({ column }) => column === name);
    const first = own.find(({ failed: broke }) => broke);
    return [
      `${name}${whose === '' ? '' : `, ${whose} version`}: ${countOf(counts.good, 'run')} good, ${String(counts.bad)} bad, ${String(counts['cannot tell'])} cannot tell`,
      ...ownNumbers.filter((one) => one.name === name).map(ownNumberText),
      ...(first === undefined ? [] : [`It broke down in ${countOf(failed, 'run')}, first: ${start(first.why)}`]),
      ...notCounted(own),
      ...(sameEveryTime ? [] : ['Asked again, it may say something else']),
    ].join('. ');
  });
}

/** Honesty counts its warnings, because no warning is not the same as good. */
function tallied(column: string, { good, bad, cannotTell }: ColumnTally, when: string): string {
  const [count, word, open] = isOwn(column) ? [good, 'good', 'cannot tell'] : [bad, 'with a warning', 'not checked'];
  return `${String(count)} of ${String(good + bad)} ${word} ${when}${unsure(cannotTell, open)}`;
}

/** The columns in which one case got worse or better, honesty included. */
export const shifts = ({ columns }: CaseChange): readonly string[] =>
  columns
    .filter(({ change }) => change === 'worse' || change === 'better')
    .map(({ column, change, before, after, mayBeChance }) => `${column} ${change} (${tallied(column, before, 'before')}, ${tallied(column, after, 'now')}${mayBeChance ? ', may be chance' : ''})`);
