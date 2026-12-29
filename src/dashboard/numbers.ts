import { numberChanges, type Measure, type NumberChange, type Numbers, type RunNumbers } from '../numbers/index.js';
import { amountOf, digitsOf, linesOf, wordFor } from '../report/index.js';

/** What every version took, ready to be shown. The first version is the old one. */
export interface PageNumbers {
  readonly heads: readonly string[];
  readonly rows: readonly { readonly version: string; readonly cells: readonly PageNumber[] }[];
}

/** One number, and `slower` or the like when it is clearly another one than in the first version. */
export interface PageNumber {
  readonly text: string;
  readonly word?: string;
}

/** What one run took, and its steps in order. */
export interface PageTook {
  readonly sum: string;
  readonly steps: readonly PageStep[];
}

export interface PageStep {
  readonly what: string;
  readonly about: string;
  readonly end: string;
}

const heads: readonly (readonly [string, Measure, (numbers: Numbers) => number | undefined, isCompared: boolean])[] = [
  ['seconds, middle run', 'seconds', ({ seconds }) => seconds?.middle, true],
  ['seconds, slowest run', 'seconds', ({ seconds }) => seconds?.slowest, false],
  ['model calls', 'modelCalls', ({ modelCalls }) => modelCalls, true],
  ['tool calls', 'toolCalls', ({ toolCalls }) => toolCalls, true],
  ['tokens', 'tokens', ({ tokens }) => tokens, true],
  ['dollars a run', 'dollars', ({ dollars }) => dollars?.perRun, true],
  ['dollars together', 'dollars', ({ dollars }) => dollars?.together, false],
];

/** One row for every version that was counted, or nothing when none was. Without any price there are no dollars. */
export function numbersIn(versions: readonly { readonly name: string; readonly numbers: Numbers | undefined }[]): PageNumbers | undefined {
  const counted = versions.flatMap(({ name, numbers }) => (numbers === undefined ? [] : [{ name, numbers }]));
  if (counted.length === 0) return undefined;
  const shown = heads.filter(([, what]) => what !== 'dollars' || counted.some(({ numbers }) => numbers.dollars !== undefined));
  const first = versions[0]!.numbers;
  const rows = counted.map(({ name, numbers }) => {
    const changes: readonly NumberChange[] = first === undefined || first === numbers ? [] : numberChanges(first, numbers);
    const cells = shown.map(([head, what, numberIn, isCompared]): PageNumber => {
      const value = numberIn(numbers);
      const change = isCompared ? changes.find((one) => one.what === what) : undefined;
      const word = change && wordFor(change);
      const atLeast = head === 'dollars together' && numbers.dollars?.isAll === false ? 'at least ' : '';
      return { text: value === undefined ? 'not known' : `${atLeast}${digitsOf(value)}`, ...(word !== undefined && { word }) };
    });
    return { version: name, cells };
  });
  return { heads: shown.map(([head]) => head), rows };
}

/** Names and inputs come out of a file, so they are written out as in the text report. The page shows the beginning of a long input. */
const start = (text: string): string => linesOf([text.length > 300 ? `${text.slice(0, 299)}…` : text]);
const time = (milliseconds: number | undefined): string => (milliseconds === undefined ? 'time not known' : milliseconds < 1 ? 'under 0.001 s' : amountOf('seconds', milliseconds / 1000));

function stepOf(step: RunNumbers['steps'][number]): PageStep {
  if (step.kind === 'tool') return { what: start(step.tool), about: step.input === undefined ? '' : start(JSON.stringify(step.input)), end: step.end === 'no result' ? 'no result' : `${time(step.milliseconds)}${step.end === 'failed' ? ', failed' : ''}` };
  const { tokens, dollars } = step;
  const about = tokens === undefined ? 'tokens not known' : `read ${amountOf('tokens', tokens.input + tokens.cacheRead + tokens.cacheWrite)} tokens, wrote ${amountOf('tokens', tokens.output)}`;
  return { what: 'model', about: `${about}${dollars === undefined ? '' : `, ${amountOf('dollars', dollars)}`}`, end: time(step.milliseconds) };
}

/** What one run took. A run whose recording is not whole has nothing to show, and says so. */
export function pageTook({ seconds, spent, steps, notKnown }: RunNumbers): PageTook {
  const tools = steps.filter(({ kind }) => kind === 'tool').length;
  const count = (many: number, what: string): string => `${String(many)} ${what}${many === 1 ? '' : 's'}`;
  if (steps.length === 0) return { sum: `Its steps are not known: ${notKnown.join(', ')}`, steps: [] };
  const money = spent && `${spent.isAll ? '' : 'at least '}${amountOf('dollars', spent.dollars)}`;
  return { sum: [seconds === undefined ? 'time not known' : amountOf('seconds', seconds), count(steps.length - tools, 'model call'), count(tools, 'tool call'), ...(money === undefined ? [] : [money])].join(', '), steps: steps.map(stepOf) };
}
