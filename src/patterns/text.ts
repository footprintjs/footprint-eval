import { named } from '../difference/index.js';
import { countOf, leftOut, linesOf } from '../report/index.js';
import type { Patterns } from './findPatterns.js';
import type { ToolUse } from './toolUse.js';
import type { Unusual } from './unusual.js';
import type { Way } from './ways.js';

/** The longest list a person still reads. The object holds all of it. */
const most = 20;
const firstOf = <One>(all: readonly One[], line: (one: One) => string, what: string): readonly string[] => [...all.slice(0, most).map(line), ...(all.length > most ? [`and ${countOf(all.length - most, `more ${what}`)}`] : [])];

const wayLine = (width: number) => ({ way, runs, crashed }: Way): string => {
  const note = crashed.length === 0 ? '' : ` [${crashed.length === runs.length ? 'all' : String(crashed.length)} crashed]`;
  return `${String(runs.length).padStart(width)} ${runs.length === 1 ? 'run: ' : 'runs:'} ${way}${note}`;
};
const unusualLine = ({ run, way, crashed, usual, wentUsual, of }: Unusual): string => `- ${named(run)}: ${way}${crashed ? ' [crashed]' : ''}. ${String(wentUsual)} of ${String(of)} runs with this question went: ${usual}`;
const toolLine = ({ tool, runs, calls, failed, noResult, repeatedIn }: ToolUse): string =>
  `- ${named(tool)}: in ${countOf(runs, 'run')}, ${countOf(calls, 'call')}, ${String(failed)} failed, ${noResult > 0 ? `${String(noResult)} without a result, ` : ''}more than once in ${countOf(repeatedIn, 'run')}`;
const setAside = (runs: readonly string[], why: string): readonly string[] => (runs.length === 0 ? [] : [`${countOf(runs.length, 'run')} set aside, because ${why}: ${firstOf(runs, named, 'run').join(', ')}`]);

function unusualLines({ unusual, questions: { asked, withUsualWay } }: Patterns): readonly string[] {
  const without = asked - withUsualWay;
  return [
    ...(unusual.length > 0 ? [`${countOf(unusual.length, 'run')} went another way than usual for the same question. That can be right, and the usual way can be wrong.`, ...firstOf(unusual, unusualLine, 'run')] : withUsualWay > 0 ? ['No run went another way than usual for the same question. The usual way can still be wrong.'] : []),
    ...(without > 0 ? [`${String(without)} of ${countOf(asked, 'question')} ${without === 1 ? 'has' : 'have'} no usual way: asked only once, or no way was taken by more than half of the runs.`] : []),
  ];
}

/** The patterns as plain text. It names tools and ids of runs, and never what was asked, answered or found. */
export function patternsText(patterns: Patterns): string {
  const { runs, ways, tools, cutOff, hidden, refused } = patterns;
  const width = String(ways[0]?.runs.length ?? 0).length;
  return linesOf([
    runs === 0 ? 'No run to look at.' : `${countOf(runs, 'run')}, ${countOf(ways.length, 'way')}`,
    ...firstOf(ways, wayLine(width), 'way'),
    ...(runs === 0 ? [] : ['', ...unusualLines(patterns)]),
    ...(tools.length > 0 ? ['', 'Tools', ...firstOf(tools, toolLine, 'tool')] : []),
    ...(refused.length + cutOff.length + hidden.length > 0 ? [''] : []),
    ...leftOut({ refused, unmatched: [] }),
    ...setAside(cutOff, 'the recording was cut off'),
    ...setAside(hidden, 'the questions and tools were hidden when it was saved'),
  ]);
}
