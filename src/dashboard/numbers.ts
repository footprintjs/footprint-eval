import { numberChanges, type Measure, type NumberChange, type Numbers, type RunNumbers } from '../numbers/index.js';
import { amountOf, digitsApart, digitsOf, linesOf, wordFor } from '../report/index.js';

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

/** Enough digits in one column to see every difference that has a word. The first version is on top. */
const digitsFor = ([top, ...later]: readonly { readonly value: number | undefined; readonly word: string | undefined }[]): number =>
  Math.max(3, ...later.flatMap(({ value, word }) => (word === undefined || value === undefined || top?.value === undefined ? [] : [digitsApart(top.value, value)])));

/** One row for every version, or nothing when none was counted. Without any price there are no dollars. */
export function numbersIn(versions: readonly { readonly name: string; readonly numbers: Numbers | undefined }[]): PageNumbers | undefined {
  if (versions.every(({ numbers }) => numbers === undefined)) return undefined;
  const first = versions[0]!.numbers;
  const changes = versions.map(({ numbers }): readonly NumberChange[] => (first === undefined || numbers === undefined || first === numbers ? [] : numberChanges(first, numbers)));
  const columns = heads.filter(([, what]) => what !== 'dollars' || versions.some(({ numbers }) => numbers?.dollars !== undefined)).map(([head, what, numberIn, isCompared]) => {
    const found = versions.map(({ numbers }, at) => {
      const change = isCompared ? changes[at]!.find((one) => one.what === what) : undefined;
      const value = numbers && numberIn(numbers);
      return { value, none: numbers === undefined ? 'not counted' : 'not known', word: change && wordFor(change, [first && numberIn(first), value]), start: head === 'dollars together' && numbers?.dollars?.isAll === false ? 'at least ' : '' };
    });
    const digits = digitsFor(found);
    return { head, cells: found.map(({ value, none, word, start: before }): PageNumber => ({ text: value === undefined ? none : `${before}${digitsOf(value, digits)}`, ...(word !== undefined && { word }) })) };
  });
  return { heads: columns.map(({ head }) => head), rows: versions.map(({ name }, at) => ({ version: name, cells: columns.map(({ cells }) => cells[at]!) })) };
}

/** Names and inputs come out of a file, so they are written out as in the text report. The page shows the beginning of a long input. */
const start = (text: string): string => linesOf([text.length > 300 ? `${[...text.slice(0, 600)].slice(0, 299).join('')}…` : text]);
const time = (milliseconds: number | undefined): string => (milliseconds === undefined ? 'time not known' : milliseconds < 1 ? 'under 0.001 s' : amountOf('seconds', milliseconds / 1000));

const helps = { memory: 'model, to shorten a memory', skill: 'model, to choose a skill' } as const;

function stepOf(step: RunNumbers['steps'][number]): PageStep {
  const whose = step.at === undefined ? '' : ` in ${start(step.at)}`;
  if (step.kind === 'tool') return { what: `${start(step.tool)}${whose}`, about: step.input === undefined ? '' : start(JSON.stringify(step.input)), end: step.end === 'no result' ? 'no result' : `${time(step.milliseconds)}${step.end === 'failed' ? ', failed' : ''}` };
  const { tokens, dollars } = step;
  const whole = (count: number): string => count.toLocaleString('en-US');
  const about = tokens === undefined ? 'tokens not known' : `read ${whole(tokens.input + tokens.cacheRead + tokens.cacheWrite)} tokens, wrote ${whole(tokens.output)}${tokens.thinking === 0 ? '' : `, thought ${whole(tokens.thinking)} beside that`}`;
  return { what: step.helps === undefined ? `model${whose}` : helps[step.helps], about: `${about}${dollars === undefined ? '' : `, ${amountOf('dollars', dollars)}`}`, end: time(step.milliseconds) };
}

/** What one run took, or at least what is known of it. A run whose recording is not whole has nothing to show, and says so. */
export function pageTook({ seconds, modelCalls, spent, atLeast, steps, notKnown }: RunNumbers): PageTook {
  const tools = steps.filter(({ kind }) => kind === 'tool').length;
  const count = (many: number, what: string): string => `${String(many)} ${what}${many === 1 ? '' : 's'}`;
  if (steps.length === 0) return { sum: `Its steps are not known: ${notKnown.join(', ')}`, steps: [] };
  const money = spent && (spent.isAll ? amountOf('dollars', spent.dollars) : spent.dollars === 0 ? 'cost not known' : `at least ${amountOf('dollars', spent.dollars)}`);
  const lasted = seconds !== undefined ? amountOf('seconds', seconds) : atLeast?.seconds === undefined ? 'time not known' : `at least ${amountOf('seconds', atLeast.seconds)}`;
  // A call that no step shows may be missing when their number is not known.
  const calls = modelCalls !== undefined ? count(modelCalls, 'model call') : `at least ${count(atLeast?.modelCalls ?? steps.length - tools, 'model call')}`;
  return { sum: [lasted, calls, count(tools, 'tool call'), ...(money === undefined ? [] : [money])].join(', '), steps: steps.map(stepOf) };
}
