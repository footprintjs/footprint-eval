import type { CaseChange, ColumnTally } from '../compare/index.js';
import type { CaseResult, Verdicts } from '../judge/index.js';
import { builtIn } from '../strategy/index.js';
import { countOf } from './lines.js';

const isOwn = (column: string): boolean => !builtIn.includes(column);
/** An AI judge can write a page. The report shows its beginning, and the evaluation keeps all of it. */
const start = (why: string): string => (why.length > 200 ? `${why.slice(0, 199)}…` : why);

/** Without this, "bad in 1 of 5" would sound as if the other four were fine. */
const unsure = (cannotTell: number): string => (cannotTell > 0 ? ` and ${String(cannotTell)} cannot tell` : '');

/** What the strategies you brought object to in one case, each with its first reason. */
export function objections({ runs }: CaseResult): readonly string[] {
  const own = (runs[0]?.cells ?? []).map(({ column }) => column).filter(isOwn);
  return own.flatMap((name) => {
    const said = (wanted: string) => runs.flatMap(({ cells }) => cells.filter(({ column, verdict }) => column === name && verdict === wanted));
    const [bad, open] = [said('bad'), said('cannot tell').length];
    return bad.length > 0 ? [`${name}: bad in ${String(bad.length)} of ${String(runs.length)}${unsure(open)}, ${start(bad[0]!.why)}`] : [];
  });
}

/** One line for every strategy you brought. A strategy that broke down says so, because its silence would look like praise. */
export function columnLines({ columns, cases }: Pick<Verdicts, 'columns' | 'cases'>, whose = ''): readonly string[] {
  return columns.filter(({ name }) => isOwn(name)).map(({ name, counts, failed, sameEveryTime }) => {
    const first = cases.flatMap(({ runs }) => runs.flatMap(({ cells }) => cells)).find((cell) => cell.column === name && cell.failed);
    return [
      `${name}${whose === '' ? '' : `, ${whose} version`}: ${countOf(counts.good, 'run')} good, ${String(counts.bad)} bad, ${String(counts['cannot tell'])} cannot tell`,
      ...(first === undefined ? [] : [`It broke down in ${countOf(failed, 'run')}, first: ${start(first.why)}`]),
      ...(sameEveryTime ? [] : ['Asked again, it may say something else']),
    ].join('. ');
  });
}

/** Honesty counts its warnings, because no warning is not the same as good. */
function tallied(column: string, { good, bad, cannotTell }: ColumnTally, when: string): string {
  const [count, word] = isOwn(column) ? [good, 'good'] : [bad, 'with a warning'];
  return `${String(count)} of ${String(good + bad)} ${word} ${when}${unsure(cannotTell)}`;
}

/** The columns in which one case got worse or better, honesty included. */
export const shifts = ({ columns }: CaseChange): readonly string[] =>
  columns
    .filter(({ change }) => change === 'worse' || change === 'better')
    .map(({ column, change, before, after, mayBeChance }) => `${column} ${change} (${tallied(column, before, 'before')}, ${tallied(column, after, 'now')}${mayBeChance ? ', may be chance' : ''})`);
