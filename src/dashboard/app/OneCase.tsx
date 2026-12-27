import type { PageRow } from '../data.js';
import { signed } from '../words.js';

interface Props {
  readonly row: PageRow;
  readonly columns: readonly string[];
  readonly version: string;
}

/** One question in one version: every answer, and what every column says about it. */
export const OneCase = ({ row, columns, version }: Props) => (
  <aside aria-live="polite">
    <p className="note">{version}</p>
    <h2 className="text">{row.question}</h2>
    {row.runs.map(({ answer, cells }, i) => (
      <section key={i}>
        {row.runs.length > 1 && <h3>Run {i + 1}</h3>}
        <blockquote className="text">{answer ?? 'There is no answer.'}</blockquote>
        <dl>
          {cells.map((cell, at) => (
            <div key={columns[at]}>
              <dt>{columns[at]}</dt>
              <dd className="text"><b className={cell.verdict === 'bad' ? 'bad' : undefined}>{signed(cell)}</b> {cell.why}</dd>
            </div>
          ))}
        </dl>
      </section>
    ))}
  </aside>
);
