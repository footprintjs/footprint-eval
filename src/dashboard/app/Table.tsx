import { VizTable } from 'vizfootprint/ui/table';

import type { PageVersion } from '../data.js';
import { worst } from '../words.js';

interface Props {
  readonly version: PageVersion;
  readonly columns: readonly string[];
  readonly open: string;
  readonly choose: (id: string) => void;
}

/** One version in words, to sort and to read aloud. The fields are numbered, because a column of yours may be called "id". */
export const Table = ({ version: { name, rows }, columns, open, choose }: Props) => (
  <details>
    <summary><bdi>{name}</bdi> as a table</summary>
    <p className="note">Press a row to read the answer. Press a column name to sort.</p>
    <VizTable
      viewId="table"
      ariaLabel={`${name}: every question, every column`}
      width={1040}
      height={Math.min(rows.length * 25 + 82, 640)}
      columns={['question', ...columns.map((_, at) => `c${String(at)}`)]}
      labels={{ question: 'question', ...Object.fromEntries(columns.map((column, at) => [`c${String(at)}`, column])) }}
      data={rows.map((row) => ({ id: row.id, question: row.question, ...Object.fromEntries(columns.map((_, at) => [`c${String(at)}`, worst(row, at)])) }))}
      selected={open}
      onEmit={({ rawValue }) => { if (typeof rawValue === 'string') choose(rawValue); }}
    />
  </details>
);
