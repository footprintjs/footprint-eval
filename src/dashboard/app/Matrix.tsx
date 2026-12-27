import { VizTable } from 'vizfootprint/ui/table';

import type { PageVersion } from '../data.js';
import { worst } from '../words.js';

interface Props {
  readonly version: PageVersion;
  readonly columns: readonly string[];
  readonly open: string;
  readonly choose: (id: string) => void;
}

/** Every question and every column of one version. The fields are numbered, because a column of yours may be called "id". */
export const Matrix = ({ version: { name, about, rows }, columns, open, choose }: Props) => (
  <section>
    <h2><bdi>{name}</bdi>: every question, every column</h2>
    <p className="note"><bdi>{about}</bdi> Press a row to read the answer. Press a column name to sort.</p>
    <VizTable
      viewId="matrix"
      ariaLabel={`${name}: every question, every column`}
      width={1040}
      height={Math.min(rows.length * 25 + 82, 640)}
      columns={['question', ...columns.map((_, at) => `c${String(at)}`)]}
      labels={{ question: 'question', ...Object.fromEntries(columns.map((column, at) => [`c${String(at)}`, column])) }}
      data={rows.map((row) => ({ id: row.id, question: row.question, ...Object.fromEntries(columns.map((_, at) => [`c${String(at)}`, worst(row, at)])) }))}
      selected={open}
      onEmit={({ rawValue }) => { if (typeof rawValue === 'string') choose(rawValue); }}
    />
  </section>
);
