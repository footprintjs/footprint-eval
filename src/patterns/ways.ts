import { named } from '../difference/index.js';
import type { ToolCall } from '../recording/index.js';
import { whatRepeats } from '../repeats/index.js';

/** The way one run went. */
export interface Taken {
  readonly run: string;
  readonly way: string;
  /** The run ended in an error. */
  readonly crashed: boolean;
}

/** One way through the agent, and every run that went it. */
export interface Way {
  /** The tools in order. A comma stands between two steps, a plus between tools that the model asked for together. */
  readonly way: string;
  readonly runs: readonly string[];
  /** Those of `runs` that ended in an error. */
  readonly crashed: readonly string[];
}

/** The way of a run that called no tool. */
export const noTool = 'no tool';

/** The tools of one run in order. Tools asked for together are one step: the model had seen no result of either, so their order says nothing. */
export function wayOf(calls: readonly ToolCall[]): string {
  const steps = new Map<number, string[]>();
  for (const { tool, end, reply, at } of calls) steps.set(reply, [...(steps.get(reply) ?? []), `${named(tool)}${at === undefined ? '' : ` in ${named(at)}`}${end === 'worked' ? '' : ` (${end})`}`]);
  return calls.length === 0 ? noTool : [...steps.values()].map((tools) => tools.sort().join(' + ')).join(', ');
}

/** Groups the runs that went the same way, the most frequent way first. */
export function sameWay(taken: readonly Taken[]): readonly Way[] {
  const crashed = new Set(taken.filter((one) => one.crashed).map(({ run }) => run));
  return whatRepeats(taken.map(({ way, run }) => ({ what: way, where: run }))).map(({ what, seenIn }) => ({ way: what, runs: seenIn, crashed: seenIn.filter((run) => crashed.has(run)) }));
}
