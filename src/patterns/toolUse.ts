import type { ToolCall } from '../recording/index.js';

/** How one tool was used, over all runs. */
export interface ToolUse {
  readonly tool: string;
  /** Runs that called it at least once. */
  readonly runs: number;
  readonly calls: number;
  /** Calls that were refused, never ended, or reported a failure. */
  readonly failed: number;
  /** Runs that called it more than once. */
  readonly repeatedIn: number;
}

/** Counts every tool. The one that most runs needed comes first. */
export function toolUse(callsOfRuns: readonly (readonly ToolCall[])[]): readonly ToolUse[] {
  const uses = new Map<string, { tool: string; runs: number; calls: number; failed: number; repeatedIn: number }>();
  for (const calls of callsOfRuns) {
    for (const tool of new Set(calls.map((one) => one.tool))) {
      const [use, mine] = [uses.get(tool) ?? { tool, runs: 0, calls: 0, failed: 0, repeatedIn: 0 }, calls.filter((one) => one.tool === tool)];
      use.runs++;
      use.calls += mine.length;
      use.failed += mine.filter(({ worked }) => !worked).length;
      if (mine.length > 1) use.repeatedIn++;
      uses.set(tool, use);
    }
  }
  return [...uses.values()].sort((a, b) => b.runs - a.runs || (a.tool < b.tool ? -1 : 1));
}
