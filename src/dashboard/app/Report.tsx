import { useMemo, useState } from 'react';

import type { PageData } from '../data.js';
import { mapOf } from '../map.js';
import { Choice } from './Choice.js';
import type { Chosen } from './Drawing.js';
import { Numbers } from './Numbers.js';
import { OneCase } from './OneCase.js';
import { Table } from './Table.js';
import { VerdictMap } from './VerdictMap.js';

/** What can be shown: all questions, or only those that got worse in one of the later versions. */
const filtersOf = ({ versions }: PageData) => {
  const later = versions.flatMap(({ name, worse }, version) => (worse === undefined ? [] : [{ name: versions.length === 2 ? 'Only what got worse' : `Worse in ${name}`, version, ids: worse }]));
  return later.map((one) => ({ ...one, name: `${one.name} (${String(one.ids.length)})` }));
};

/** The page: the map, the answer behind the open tile, and the same in words. */
export function Report({ data }: { readonly data: PageData }) {
  const { title, versions, columns, numbers } = data;
  const whole = useMemo(() => mapOf(data), [data]);
  const filters = useMemo(() => filtersOf(data), [data]);
  // 0 is everything.
  const [shown, show] = useState(0);
  const filter = filters[shown - 1];
  const map = useMemo(() => (filter === undefined ? whole : { ...whole, rows: whole.rows.filter(({ id }) => filter.ids.includes(id)) }), [whole, filter]);
  // It opens on the first tile there is, which belongs to the question with the most objections.
  const [chosen, choose] = useState<Chosen>(() => {
    const [row] = map.rows;
    const at = Math.max(row?.tiles.findIndex((tile) => tile?.kind === 'bad') ?? 0, 0);
    return { id: row?.id ?? '', column: map.slots[at]!.column, version: map.slots[at]!.version };
  });
  const version = versions[chosen.version]!;
  /** What is open must be on the map, so the first question that is left opens when the open one goes. */
  function filterBy(at: number): void {
    const next = filters[at - 1];
    show(at);
    if (next !== undefined && !next.ids.includes(chosen.id)) choose({ id: whole.rows.find(({ id }) => next.ids.includes(id))!.id, column: 0, version: next.version });
  }
  return (
    <main>
      <h1>{title}</h1>
      {numbers && <Numbers numbers={numbers} />}
      {filters.length > 0 && <Choice title={`Questions, compared with ${versions[0]!.name}`} names={[`All (${String(whole.rows.length)})`, ...filters.map(({ name }) => name)]} chosen={shown} choose={filterBy} empty={filters.flatMap(({ ids }, at) => (ids.length === 0 ? [at + 1] : []))} />}
      <div className="top">
        <VerdictMap data={data} map={map} chosen={chosen} choose={choose} isPart={filter !== undefined} />
        <aside>
          {versions.length > 1 && <Choice title="The answer of" names={versions.map(({ name }) => name)} chosen={chosen.version} choose={(at) => choose({ ...chosen, version: at })} />}
          <p className="note text">{version.runs === 1 ? '1 run' : `${String(version.runs)} runs`} of these questions. {version.about}</p>
          <OneCase row={version.rows.find(({ id }) => id === chosen.id)} question={map.rows.find(({ id }) => id === chosen.id)?.question ?? 'There are no questions.'} columns={columns} column={chosen.column} />
        </aside>
      </div>
      <Table version={filter === undefined ? version : { ...version, rows: version.rows.filter(({ id }) => filter.ids.includes(id)) }} columns={columns} open={chosen.id} choose={(id) => choose({ ...chosen, id })} />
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
