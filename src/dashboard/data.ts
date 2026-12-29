import type { CaseResult, Verdicts } from '../judge/index.js';
import { columnLines, leftOut, linesOf, inFull } from '../report/index.js';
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

/** Everything the page shows, and nothing else: no recording and no list of expected answers. A reason may quote one. */
export interface PageData {
  readonly title: string;
  readonly columns: readonly string[];
  readonly versions: readonly PageVersion[];
}

export interface PageVersion {
  readonly name: string;
  readonly about: string;
  /** Runs that ask one of the questions, each counted once. */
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

/** Written out as in the text report, because on the page these words share a line with our own sentences. */
const plain = (text: string): string => linesOf([text]);

const rowOf = ({ id, runs }: CaseResult, question: string): PageRow => ({
  id,
  question,
  runs: runs.map(({ answer, cells }) => ({ ...(answer !== undefined && { answer }), cells: cells.map(({ column: _, ...cell }) => cell) })),
});

function versionOf({ name, about = '', evaluation }: Version, questions: ReadonlyMap<string, string>): PageVersion {
  const { cases, columns } = evaluation;
  const sorted = [...cases].sort((a, b) => needsAPersonFirst.indexOf(a.result) - needsAPersonFirst.indexOf(b.result));
  // By their ids, because a run whose question is in two cases stands in both.
  const runs = new Set(cases.flatMap((one) => one.runs.flatMap(({ runId }) => runId ?? []))).size;
  return {
    name: plain(name),
    about,
    runs,
    counts: columns.map(({ counts }) => counts),
    rows: sorted.map((one) => rowOf(one, questions.get(one.id)!)),
    // Only what the map cannot show.
    remarks: [...(runs === 0 ? ['No saved run of this version asks any of these questions.'] : []), ...columnLines({ cases, columns: columns.filter(({ failed, sameEveryTime }) => failed > 0 || !sameEveryTime) }), ...leftOut(evaluation)].map(plain),
  };
}

/** Picks out what the page shows. Refuses what would make a page that misleads. */
export function dataOf({ title = 'What did the agent get wrong?', versions }: { readonly title?: string; readonly versions: readonly Version[] }): PageData {
  if (!Array.isArray(versions) || versions.length === 0) throw new TypeError('versions must be a list with at least one version');
  const names = versions.map(({ name }) => name);
  if (names.some((name) => typeof name !== 'string' || name.trim() === '')) throw new TypeError('every version needs a name');
  if (new Set(names.map(plain)).size < names.length) throw new TypeError('two versions have the same name');
  const columnsOf = ({ name, evaluation }: Version): readonly string[] => {
    if (!Array.isArray(evaluation?.columns)) throw new TypeError(`version "${name}" has no evaluation with columns. Judge it again with this version of footprint-eval`);
    return evaluation.columns.map((column) => column.name);
  };
  const columns = columnsOf(versions[0]!);
  const odd = versions.find((version) => columnsOf(version).join('\n') !== columns.join('\n'));
  if (odd !== undefined) throw new TypeError(`version "${odd.name}" was judged by other strategies than "${names[0]!}", so the two cannot stand side by side`);
  const questions = questionsOf(versions);
  return { title, columns: columns.map(plain), versions: versions.map((version) => versionOf(version, questions)) };
}

/**
 * What the page calls every case. Versions share a row by the id of the case, so an id with two questions is refused:
 * an answer would end up below a question it was never asked. Two cases with one question also show their id.
 */
function questionsOf(versions: readonly Version[]): ReadonlyMap<string, string> {
  const asked = new Map<string, { readonly question: string; readonly by: string }>();
  for (const { name, evaluation } of versions) {
    for (const { id, question: words, after } of evaluation.cases) {
      const question = inFull(words, after);
      const first = asked.get(id) ?? { question, by: name };
      if (first.question !== question) throw new TypeError(`case "${id}" asks something else in "${name}" than in "${first.by}". Give a changed question an id of its own`);
      asked.set(id, first);
    }
  }
  const ids = new Map<string, number>();
  for (const { question } of asked.values()) ids.set(question, (ids.get(question) ?? 0) + 1);
  return new Map([...asked].map(([id, { question }]) => [id, ids.get(question)! > 1 ? `${question} (${id})` : question]));
}
