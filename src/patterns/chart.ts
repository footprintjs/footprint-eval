import { decide, flowChart } from 'footprintjs';

import { isHidden, toolCalls, type SavedRun, type ToolCall } from '../recording/index.js';
import { toolUse, type ToolUse } from './toolUse.js';
import { byQuestion, leftTheUsual, type Questions, type Unusual } from './unusual.js';
import { sameWay, wayOf, type Taken, type Way } from './ways.js';

/** What the flowchart ends with. */
export interface Found {
  looked: number;
  cutOff: readonly string[];
  hidden: readonly string[];
  ways: readonly Way[];
  questions: Questions;
  unusual: readonly Unusual[];
  tools: readonly ToolUse[];
}
interface State extends Found {
  /** The most runs that answered one and the same question. */
  mostRunsOfOneQuestion: number;
}

/** Looks for patterns, step by step. Questions and answers stay outside the flowchart, so its record holds only names of tools, ids and counts. */
export function patternsChart(all: readonly SavedRun[]) {
  // Sorted, so that the order of the files changes nothing.
  const sorted = [...all].sort((a, b) => (a.id < b.id ? -1 : 1));
  const calls = new Map<string, readonly ToolCall[]>();
  const callsOf = ({ id }: SavedRun): readonly ToolCall[] => calls.get(id)!;
  const taken = (some: readonly SavedRun[]): readonly Taken[] => some.map((run) => ({ run: run.id, way: wayOf(callsOf(run)), crashed: run.failed }));
  let runs: readonly SavedRun[] = [];
  let groups: readonly (readonly SavedRun[])[] = [];

  return flowChart<State>(
    'List the tools of every run',
    () => { for (const { id, recording } of sorted) calls.set(id, toolCalls(recording.events)); },
    'list-tools',
    { description: 'In order. That is the way of the run. Tools the model asked for together are one step' },
  )
    .addFunction(
      'Set aside runs that cannot be compared',
      (scope) => {
        const whole = sorted.filter((run) => run.whole);
        runs = whole.filter((run) => !isHidden(run, callsOf(run)));
        groups = byQuestion(runs);
        scope.cutOff = sorted.filter((run) => !run.whole).map(({ id }) => id);
        scope.hidden = whole.filter((run) => isHidden(run, callsOf(run))).map(({ id }) => id);
        scope.looked = runs.length;
        scope.mostRunsOfOneQuestion = Math.max(0, ...groups.map(({ length }) => length));
      },
      'set-aside',
      'Where a recording was cut off, a tool could be missing. Where its contents were hidden, different questions can look the same',
    )
    .addFunction('Count how each tool was used', (scope) => { scope.tools = toolUse(runs.map(callsOf)); }, 'count-tools', 'In how many runs, how often it failed, and how many runs called it more than once')
    .addFunction('Group runs that went the same way', (scope) => { scope.ways = sameWay(taken(runs)); }, 'group', 'The most frequent way comes first')
    .addDeciderFunction(
      'Was a question asked more than once?',
      (scope) => decide(scope, [{ then: 'find-unusual', when: { mostRunsOfOneQuestion: { gt: 1 } }, label: 'a question was asked more than once' }], { branch: 'nothing-usual', label: 'every question was asked once' }),
      'asked-again',
      'Only then can a run be held against others with the same question',
    )
    .addFunctionBranch('find-unusual', 'Find runs that left the usual way', (scope) => void Object.assign(scope, leftTheUsual(groups.map(taken))), 'Usual is what more than half of the runs with the same question did')
    .addFunctionBranch('nothing-usual', 'Call nothing unusual', (scope) => void Object.assign(scope, { questions: { asked: groups.length, withUsualWay: 0 }, unusual: [] }), 'There is nothing to hold a run against')
    .end()
    .build();
}
