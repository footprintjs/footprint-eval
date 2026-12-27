import { VizBar } from 'vizfootprint/ui/bar';

import type { PageData } from '../data.js';
import { barsOf } from '../words.js';

interface Props {
  readonly data: PageData;
  readonly column: number;
  readonly chosen: string;
  readonly choose: (version: string) => void;
}

const colors: Readonly<Record<string, string>> = { 'bad': 'var(--vzf-danger)', 'cannot tell': 'var(--vzf-ink-faint)' };

/** How much each version was objected to. Pressing a bar opens its version. */
export function Bars({ data, column, chosen, choose }: Props) {
  const isOne = data.versions.length === 1;
  const title = isOne ? 'Objections in every column' : `${data.columns[column]!}: objections per version`;
  return (
    <figure>
      <figcaption>
        <b>{title}</b>
        <span>In percent of the runs.{isOne ? '' : ' Press a bar to open that version.'}</span>
      </figcaption>
      <VizBar
        viewId="objections"
        ariaLabel={title}
        label={isOne ? 'column' : 'version'}
        field="category"
        groupField="group"
        // Says what is measured, and that nobody can put another field on an axis.
        measurement={{ statistic: 'share of the runs', unit: '%', scope: title, window: 'all runs that were judged' }}
        measure={{ field: 'count', label: 'Runs', unit: '%' }}
        colorOf={(group) => colors[group]!}
        width={540}
        height={250}
        data={barsOf(data, column)}
        selected={isOne ? null : chosen}
        onEmit={({ rawValue }) => { if (!isOne && typeof rawValue === 'string') choose(rawValue); }}
      />
    </figure>
  );
}
