/** Every flowchart in `src`, built with nothing in it, so that it can be drawn. A test notices when one is missing here. */
import type { RunnableFlowChart } from 'footprintjs';

import { askChart, sendChart } from '../src/aiJudge/askChart.js';
import { lookChart } from '../src/aiJudge/lookChart.js';
import { changeOf, compareChart } from '../src/compare/chart.js';
import { judgeChart } from '../src/judge/chart.js';
import { judgeOne } from '../src/judge/judgeOne.js';
import { lookOnce } from '../src/judge/looks.js';
import { patternsChart } from '../src/patterns/chart.js';
import { settleChart } from '../src/people/chart.js';
import { releaseChart } from '../src/release/chart.js';
import { oneRun, runsChart } from '../src/run/chart.js';
import { judgeVersion, tableChart } from '../src/table/chart.js';
import { talkChart } from '../src/talk/chart.js';

const [cases, none] = [[{ id: 'a', question: 'q', expect: { says: ['b'] } }], { runs: [], refused: [] }];
const untouched = (): never => { throw new Error('a drawing runs no step'); };
const ask = { setAside: untouched, send: untouched, save: untouched, orStop: () => untouched };

/** By folder: a title for each flowchart, and the flowchart. */
export const flowcharts: Readonly<Record<string, Readonly<Record<string, RunnableFlowChart>>>> = {
  judge: {
    'One evaluation': judgeChart({ cases, ...none }),
    'Judge one run': judgeOne()(),
    'One strategy looks at one run': lookOnce([], [], [], [])({ at: 0, caseId: 'a', column: 'the strategy' }),
  },
  compare: { 'Compare two versions': compareChart(cases, none, none), 'What changed in one case': changeOf() },
  aiJudge: {
    'One look': lookChart({ comparable: true, findSaved: untouched, askChart: untouched, orStop: () => untouched }),
    'Ask the model': askChart(ask),
    'Send it': sendChart(ask),
  },
  patterns: { 'Find patterns': patternsChart([]) },
  release: { 'May it go out?': releaseChart(undefined, { columns: [] }) },
  people: { 'What do people say?': settleChart([]) },
  run: { 'All questions to all versions': runsChart({ look: untouched, begin: untouched, make: untouched, end: untouched }), 'One run': oneRun(untouched)({ version: 'a', id: 'a', asks: ['q'], nth: 1 }) },
  table: { 'Many versions in one table': tableChart(cases, [{ name: 'a', read: none }, { name: 'b', read: none }], 'a'), 'Judge one version': judgeVersion(cases, [{ name: 'a', read: none }])('a') },
  talk: { 'One talk': talkChart({ atMost: 1, next: untouched, answerTo: untouched }) },
};
