import { useMemo, useState } from 'react';

import type { PageData } from '../data.js';
import { mapOf } from '../map.js';
import { Choice } from './Choice.js';
import type { Chosen } from './Drawing.js';
import { OneCase } from './OneCase.js';
import { Table } from './Table.js';
import { VerdictMap } from './VerdictMap.js';

/** The page: the map, the answer behind the open tile, and the same in words. */
export function Report({ data }: { readonly data: PageData }) {
  const { title, versions, columns } = data;
  const map = useMemo(() => mapOf(data), [data]);
  // It opens on the first tile there is, which belongs to the question with the most objections.
  const [chosen, choose] = useState<Chosen>(() => {
    const [row] = map.rows;
    const at = Math.max(row?.tiles.findIndex((tile) => tile?.kind === 'bad') ?? 0, 0);
    return { id: row?.id ?? '', column: map.slots[at]!.column, version: map.slots[at]!.version };
  });
  const version = versions[chosen.version]!;
  return (
    <main>
      <h1>{title}</h1>
      <div className="top">
        <VerdictMap data={data} map={map} chosen={chosen} choose={choose} />
        <aside>
          {versions.length > 1 && <Choice title="The answer of" names={versions.map(({ name }) => name)} chosen={chosen.version} choose={(at) => choose({ ...chosen, version: at })} />}
          <p className="note text">{version.runs === 1 ? '1 run' : `${String(version.runs)} runs`} of these questions. {version.about}</p>
          <OneCase row={version.rows.find(({ id }) => id === chosen.id)} question={map.rows.find(({ id }) => id === chosen.id)?.question ?? 'There are no questions.'} columns={columns} column={chosen.column} />
        </aside>
      </div>
      <Table version={version} columns={columns} open={chosen.id} choose={(id) => choose({ ...chosen, id })} />
      {versions.map(({ name, remarks }) => remarks.length > 0 && (
        <section key={name}>
          {versions.length > 1 && <h3>{name}</h3>}
          <ul>{remarks.map((remark) => <li key={remark}>{remark}</li>)}</ul>
        </section>
      ))}
      <p className="note">Only correctness decides what is right. For honesty, nothing to object to means that the run’s own record gives no reason to doubt the answer, not that it is true. With few runs, a single difference may be luck.</p>
    </main>
  );
}
