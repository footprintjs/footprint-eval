import { whatChanged } from '../change/index.js';
import type { CaseResult, Column } from '../judge/index.js';
import type { RunNumbers } from '../numbers/index.js';
import { agreement, agreementLine } from '../people/index.js';
import { columnLines, leftOut, linesOf, mixUpRemarks, unknownLines } from '../report/index.js';
import type { PageRow, PageVersion, Version } from './data.js';
import { pageTook } from './numbers.js';

const needsAPersonFirst: readonly string[] = ['wrong', 'contradiction', 'not tested', 'right'];

/** Written out as in the text report, because on the page these words share a line with our own sentences. */
export const plain = (text: string): string => linesOf([text]);

const rowOf = ({ id, runs }: CaseResult, question: string, took: ReadonlyMap<string | undefined, RunNumbers>): PageRow => ({
  id,
  question,
  runs: runs.map(({ runId, answer, cells }) => ({ ...(answer !== undefined && { answer }), cells: cells.map(({ column: _, ...cell }) => cell), ...(took.has(runId) && { took: pageTook(took.get(runId)!) }) })),
});

/** Only what the map cannot show: a strategy that broke down or may change its mind, and old verdicts that did not count. */
const hasRemark = ({ name, failed, sameEveryTime }: Column, cases: readonly CaseResult[]): boolean =>
  failed > 0 || !sameEveryTime || cases.some(({ runs }) => runs.some(({ cells }) => cells.some((cell) => cell.column === name && cell.notCounted !== undefined)));

/** The questions that broke since the first version. A question that only one of the two was asked cannot have got worse. */
export function worseIn(first: Version, { evaluation }: Version): readonly string[] {
  const old = new Map(first.evaluation.cases.map((one) => [one.id, one]));
  return evaluation.cases.filter((one) => old.has(one.id) && whatChanged(old.get(one.id)!, one) === 'broke').map(({ id }) => id);
}

/** One version as the page shows it, with the questions that need a person first. */
export function versionOf({ name, about = '', evaluation }: Version, questions: ReadonlyMap<string, string>): PageVersion {
  const { cases, columns, numbers } = evaluation;
  const took = new Map(numbers?.runs.map((run) => [run.runId, run]));
  const sorted = [...cases].sort((a, b) => needsAPersonFirst.indexOf(a.result) - needsAPersonFirst.indexOf(b.result));
  // By their ids, because a run whose question is in two cases stands in both.
  const runs = new Set(cases.flatMap((one) => one.runs.flatMap(({ runId }) => runId ?? []))).size;
  return {
    name: plain(name),
    about,
    runs,
    counts: columns.map(({ counts }) => counts),
    rows: sorted.map((one) => rowOf(one, questions.get(one.id)!, took)),
    remarks: [...(runs === 0 ? ['No saved run of this version asks any of these questions.'] : []), ...mixUpRemarks(evaluation.mixUps), ...columnLines({ cases, columns: columns.filter((column) => hasRemark(column, cases)) }), ...agreement({ cases }).map(agreementLine), ...(numbers === undefined ? [] : unknownLines(numbers)), ...leftOut(evaluation)].map(plain),
  };
}
