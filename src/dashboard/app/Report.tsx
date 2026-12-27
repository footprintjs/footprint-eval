import { useState } from 'react';

import type { PageData } from '../data.js';
import { Bars } from './Bars.js';
import { Choice } from './Choice.js';
import { Matrix } from './Matrix.js';
import { OneCase } from './OneCase.js';

/** Which version, column and case are open, and the parts of the page that show them. */
export function Report({ data }: { readonly data: PageData }) {
  const { title, versions, columns } = data;
  const [at, openVersion] = useState(0);
  const [column, showColumn] = useState(0);
  const [id, openCase] = useState<string>();
  const version = versions[at]!;
  const row = version.rows.find((one) => one.id === id) ?? version.rows[0]!;
  const isOne = versions.length === 1;
  return (
    <main>
      <h1>{title}</h1>
      {!isOne && (
        <nav>
          <Choice title="Version" names={versions.map(({ name }) => name)} chosen={at} choose={openVersion} />
          <Choice title="Bars show" names={columns} chosen={column} choose={showColumn} />
        </nav>
      )}
      <div className="top">
        <Bars data={data} column={column} chosen={version.name} choose={(name) => openVersion(Math.max(versions.findIndex((one) => one.name === name), 0))} />
        <OneCase row={row} columns={columns} version={version.name} />
      </div>
      <Matrix version={version} columns={columns} open={row.id} choose={openCase} />
      {version.remarks.length > 0 && <ul>{version.remarks.map((remark) => <li key={remark}>{remark}</li>)}</ul>}
      <p className="note">Only correctness decides what is right. “No warning” means that the run’s own record gives no reason to doubt the answer, not that it is true. With few runs, a single difference may be luck.</p>
    </main>
  );
}
