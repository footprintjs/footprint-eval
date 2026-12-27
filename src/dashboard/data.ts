import type { CaseResult, Verdicts } from '../judge/index.js';
import { columnLines, leftOut, linesOf } from '../report/index.js';
import type { Cell, Verdict } from '../strategy/index.js';

/** One version of your agent, judged. */
export interface Version {
  /** Its name on the page. Every version has its own. */
  readonly name: string;
  /** What is special about it, in a sentence. */
  readonly about?: string;
  /** What `evaluate` gave back, or the same read from a JSON file. Judge all versions with the same strategies. */
  readonly evaluation: Verdicts;
}

/** Everything the page shows, and nothing else: no recording, no expected answer. */
export interface PageData {
  readonly title: string;
  readonly columns: readonly string[];
  readonly versions: readonly PageVersion[];
}

export interface PageVersion {
  readonly name: string;
  readonly about: string;
  /** Runs that exist. */
  readonly runs: number;
  /** One for every column, in its order. */
  readonly counts: readonly Readonly<Record<Verdict, number>>[];
  readonly rows: readonly PageRow[];
  /** What a reader has to know before trusting the page: strategies that broke down, files that were left out. */
  readonly remarks: readonly string[];
}

export interface PageRow {
  readonly id: string;
  readonly question: string;
  readonly runs: readonly { readonly answer?: string; readonly cells: readonly Omit<Cell, 'column'>[] }[];
}

const needsAPersonFirst: readonly string[] = ['wrong', 'contradiction', 'not tested', 'right'];

const rowOf = ({ id, question, runs }: CaseResult): PageRow => ({
  id,
  question,
  runs: runs.map(({ answer, cells }) => ({ ...(answer !== undefined && { answer }), cells: cells.map(({ column: _, ...cell }) => cell) })),
});

function versionOf({ name, about = '', evaluation }: Version): PageVersion {
  const { cases, columns } = evaluation;
  const sorted = [...cases].sort((a, b) => needsAPersonFirst.indexOf(a.result) - needsAPersonFirst.indexOf(b.result));
  return {
    name,
    about,
    runs: cases.flatMap(({ runs }) => runs).filter(({ runId }) => runId !== undefined).length,
    counts: columns.map(({ counts }) => counts),
    rows: sorted.map(rowOf),
    // Only what the map cannot show. Written out as in the text report, because here our own sentence and words from a file share a line.
    remarks: [...columnLines({ cases, columns: columns.filter(({ failed, sameEveryTime }) => failed > 0 || !sameEveryTime) }), ...leftOut(evaluation)].map((line) => linesOf([line])),
  };
}

/** Picks out what the page shows. Refuses what would make a page that misleads. */
export function dataOf({ title = 'What did the agent get wrong?', versions }: { readonly title?: string; readonly versions: readonly Version[] }): PageData {
  if (!Array.isArray(versions) || versions.length === 0) throw new TypeError('versions must be a list with at least one version');
  const names = versions.map(({ name }) => name);
  if (names.some((name) => typeof name !== 'string' || name.trim() === '')) throw new TypeError('every version needs a name');
  if (new Set(names).size < names.length) throw new TypeError('two versions have the same name');
  const columnsOf = ({ name, evaluation }: Version): readonly string[] => {
    if (!Array.isArray(evaluation?.columns)) throw new TypeError(`version "${name}" has no evaluation with columns. Judge it again with this version of footprint-eval`);
    return evaluation.columns.map((column) => column.name);
  };
  const columns = columnsOf(versions[0]!);
  const odd = versions.find((version) => columnsOf(version).join('\n') !== columns.join('\n'));
  if (odd !== undefined) throw new TypeError(`version "${odd.name}" was judged by other strategies than "${names[0]!}", so the two cannot stand side by side`);
  return { title, columns, versions: versions.map(versionOf) };
}
