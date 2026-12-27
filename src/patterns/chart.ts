import { decide, flowChart } from 'footprintjs';

import { toolCalls, type SavedRun, type ToolCall } from '../recording/index.js';
import { toolUse, type ToolUse } from './toolUse.js';
import { byQuestion, leftTheUsual, type Questions, type Unusual } from './unusual.js';
import { sameWay, wayOf, type Taken, type Way } from './ways.js';

/** What the flowchart ends with. */
export interface Found {
  looked: number;
  cutOff: readonly string[];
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
  const runs = all.filter(({ whole }) => whole).sort((a, b) => (a.id < b.id ? -1 : 1));
  const groups = byQuestion(runs);
  const calls = new Map<string, readonly ToolCall[]>();
  const taken = (some: readonly SavedRun[]): readonly Taken[] => some.map(({ id, failed }) => ({ run: id, way: wayOf(calls.get(id)!), crashed: failed }));

  return flowChart<State>(
    'Set aside runs that were cut off',
    (scope) => {
      scope.cutOff = all.filter(({ whole }) => !whole).map(({ id }) => id).sort();
      scope.looked = runs.length;
      scope.mostRunsOfOneQuestion = Math.max(0, ...groups.map(({ length }) => length));
    },
    'set-aside',
    { description: 'Set aside every run whose recording was cut off, because a tool could be missing from it' },
  )
    .addFunction(
      'List the tools of every run',
      () => { for (const { id, recording } of runs) calls.set(id, toolCalls(recording.events)); },
      'list-tools',
      'List the tools of every run in order. That is its way. Tools the model asked for together are one step',
    )
    .addFunction('Group runs that went the same way', (scope) => { scope.ways = sameWay(taken(runs)); }, 'group', 'Group the runs that went the same way, the most frequent way first')
    .addDeciderFunction(
      'Was a question asked more than once?',
      (scope) => decide(scope, [{ then: 'find-unusual', when: { mostRunsOfOneQuestion: { gt: 1 } }, label: 'a question was asked more than once' }], { branch: 'nothing-usual', label: 'every question was asked once' }),
      'asked-again',
      'See whether a question was asked more than once. Only then can a run be held against others with the same question',
    )
    .addFunctionBranch(
      'find-unusual',
      'Find runs that left the usual way',
      (scope) => void Object.assign(scope, leftTheUsual(groups.map(taken))),
      'Find the runs that left the usual way of their question. Usual is what more than half of its runs did',
    )
    .addFunctionBranch(
      'nothing-usual',
      'Call nothing unusual',
      (scope) => void Object.assign(scope, { questions: { asked: groups.length, withUsualWay: 0 }, unusual: [] }),
      'Call nothing unusual, because there is nothing to hold a run against',
    )
    .end()
    .addFunction('Count how each tool was used', (scope) => { scope.tools = toolUse([...calls.values()]); }, 'count-tools', 'Count for every tool how many runs called it, how often it failed, and how many runs called it more than once')
    .build();
}
