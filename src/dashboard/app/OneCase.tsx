import type { PageRow } from '../data.js';
import { signed, worstFirst } from '../words.js';
import { Steps } from './Steps.js';

interface Props {
  /** Absent when this version was never asked the question. */
  readonly row: PageRow | undefined;
  readonly question: string;
  readonly columns: readonly string[];
  /** The column whose tile was pressed. */
  readonly column: number;
}

/** The runs behind the pressed tile, the ones that were objected to first. They keep their numbers. */
const inOrder = ({ runs }: PageRow, column: number) =>
  runs.map((run, at) => ({ ...run, at })).sort((a, b) => worstFirst.indexOf(a.cells[column]!.verdict) - worstFirst.indexOf(b.cells[column]!.verdict));

/** One question in one version: every answer, and what every column says about it. */
export const OneCase = ({ row, question, columns, column }: Props) => (
  <article>
    <h2 className="text">{question}</h2>
    {row === undefined && <p>This version was not asked this question.</p>}
    {row && inOrder(row, column).map(({ answer, cells, took, at: run }) => (
      <section key={run}>
        {row.runs.length > 1 && <h3>Run {run + 1}</h3>}
        <blockquote className="text">{answer ?? 'There is no answer.'}</blockquote>
        <dl>
          {cells.map((cell, at) => (
            <div key={columns[at]} className={at === column ? 'pressed' : undefined}>
              <dt>{columns[at]}</dt>
              <dd className="text"><b className={cell.verdict === 'bad' ? 'bad' : undefined}>{signed(cell)}</b> {cell.why}</dd>
            </div>
          ))}
        </dl>
        {took && <Steps took={took} />}
      </section>
    ))}
  </article>
);
