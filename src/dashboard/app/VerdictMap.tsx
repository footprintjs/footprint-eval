import { ChartFrame } from 'vizfootprint/ui/primitives';

import type { PageData } from '../data.js';
import { layoutOf } from '../layout.js';
import type { VerdictMap as MapData } from '../map.js';
import { Drawing, type Chosen } from './Drawing.js';

export interface MapProps {
  readonly data: PageData;
  readonly map: MapData;
  readonly chosen: Chosen;
  readonly choose: (chosen: Chosen) => void;
}

/** Our own chart, made with the building blocks of vizfootprint: every question, in every version, in every column. */
export function VerdictMap(props: MapProps) {
  const { versions, columns } = props.data;
  const names = versions.length === 1 ? columns : versions.map(({ name }) => name);
  const longest = (texts: readonly string[]): number => Math.max(...texts.map((text) => text.length), 0);
  const content = { columns: columns.length, versions: versions.length, rows: props.map.rows.length, question: longest(props.map.rows.map(({ question }) => question)), name: longest(names) };
  return (
    <figure className="map">
      <figcaption>
        <b>What was objected to</b>
        <span>The bars show the percent of runs with an objection. Below them, every question has one tile {versions.length === 1 ? 'per column' : 'per column and version'}. Press a tile to read the answer.</span>
        <span className="legend"><span><i className="bad" /> objection, darker in more of its runs</span> <span><i className="open" /> cannot tell</span> <span><i className="fine" /> nothing to object to</span></span>
      </figcaption>
      <ChartFrame>{({ width }) => <Drawing {...props} layout={layoutOf(width, content)} />}</ChartFrame>
    </figure>
  );
}
