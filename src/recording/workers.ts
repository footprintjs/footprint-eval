import { bag, isBag, type Bag } from './bag.js';
import { flowchartIn } from './outcome.js';
import type { Recording } from './types.js';

/** One agent, for one time that it was at work. */
export interface Worker {
  /** Where it stands in a whole flowchart. Empty in a run of one agent. */
  readonly at: string;
  /** The later it began, the higher. */
  readonly visit: number;
  /** What it held when it was done. */
  readonly state: Bag;
  /** The names of its steps that ran. */
  readonly ran: readonly string[];
}

const idsIn = (steps: unknown): readonly string[] => (Array.isArray(steps) ? steps.map((step) => bag(step)['stageId']).filter((id) => typeof id === 'string') : []);

/** Every agent in a run. What a whole flowchart holds itself is yours and can have any names, so it is never read as an agent's. In the order of the flowchart. An agent in which the run broke off may be missing. */
export function workersIn({ snapshot, events }: Recording): readonly Worker[] {
  const { sharedState, commitLog, subflowResults } = bag(snapshot);
  const flowchart = flowchartIn(events);
  if (flowchart === undefined) return [{ at: '', visit: 0, state: bag(sharedState), ran: idsIn(commitLog) }];
  const known = [...new Set(flowchart.models?.map(({ at }) => at))];
  // Every visit has a number behind its name. The last one stands there without a number too.
  const found = Object.entries(bag(subflowResults)).flatMap(([name, result]) => {
    const at = name.replace(/#\d+$/, '');
    const { globalContext, history } = bag(bag(result)['treeContext']);
    return at === name || !known.includes(at) || !isBag(globalContext) ? [] : [{ at, visit: Number(name.slice(at.length + 1)), state: globalContext, ran: idsIn(history).map((id) => id.replace(`${at}/`, '')) }];
  });
  // They stand there in the order in which they were done, and that is chance when they work side by side.
  return found.sort((a, b) => known.indexOf(a.at) - known.indexOf(b.at));
}
