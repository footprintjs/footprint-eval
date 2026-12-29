import { ChartFrame } from 'vizfootprint/ui/primitives';

import type { PageData } from '../data.js';
import type { VerdictMap as MapData } from '../map.js';
import { Drawing, type Chosen } from './Drawing.js';

export interface MapProps {
  readonly data: PageData;
  readonly map: MapData;
  readonly chosen: Chosen;
  readonly choose: (chosen: Chosen) => void;
  /** Only some of the questions are shown. The bars still count all of them, and the page says so. */
  readonly isPart?: boolean;
}

/** Our own chart, made with the building blocks of vizfootprint: every question, in every version, in every column. */
export function VerdictMap(props: MapProps) {
  const { versions } = props.data;
  return (
    <figure className="map">
      <figcaption>
        <b>What was objected to</b>
        <span>The bars show the percent of runs with an objection{props.isPart && ', over all questions'}. Below them, every question has one tile {versions.length === 1 ? 'per column' : 'per column and version'}. Press a tile to read the answer.</span>
        <span className="legend"><span><i className="bad" /> objection, darker in more of its judged runs</span> <span><i className="open" /> cannot tell, also as an edge below a red tile</span> <span><i className="fine" /> nothing to object to</span></span>
      </figcaption>
      <ChartFrame>{({ width }) => <Drawing {...props} room={width} />}</ChartFrame>
    </figure>
  );
}
