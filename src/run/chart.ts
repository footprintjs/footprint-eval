import { decide, flowChart } from 'footprintjs';

import type { Wanted } from './types.js';

export interface RunParts {
  /** Looks into the folder. It says what is missing there, or why nothing may be made. */
  readonly look: () => Promise<{ readonly missing: readonly Wanted[] } | { readonly whyNot: string }>;
  /** Says how many runs there will be, and writes down the questions. */
  readonly begin: () => Promise<void>;
  /** Makes one run and saves it, if there is money for it and nothing stands in the way. */
  readonly make: (wanted: Wanted) => Promise<'made' | 'failed' | 'not made'>;
  readonly end: () => void;
}
interface State {
  missing: readonly Wanted[];
  mayStart: boolean;
  whyNot: string;
  came: string[];
}

/** One run. The agent and the recording stay outside the flowchart, so neither ends up in its record. */
export const oneRun = (make: RunParts['make']) => (wanted: Wanted) =>
  flowChart<{ came: string }>('Ask a new agent, and save the run', async (scope) => { scope.came = await make(wanted); return { came: scope.came }; }, 'make', { description: 'One after the other, so that no run slows another one down' }).build();

/** All questions to all versions, as a flowchart. Before the first run it can still say no. */
export function runsChart({ look, begin, make, end }: RunParts, toMake = 1) {
  return flowChart<State>(
    'Look into the folder',
    async (scope) => {
      const seen = await look();
      scope.missing = 'missing' in seen ? seen.missing : [];
      scope.mayStart = 'missing' in seen;
      if ('whyNot' in seen) scope.whyNot = seen.whyNot;
    },
    'look',
    { description: 'Which runs are there already, and were they asked the same questions?' },
  )
    // A missing fact never starts anything: it needs a rule of its own.
    .addDeciderFunction('May it start?', (scope) => decide(scope, [{ then: 'begin', when: { mayStart: { eq: true } }, label: 'nothing stands in the way' }], { branch: 'refuse', label: 'something stands in the way' }), 'may-start', 'Not with more runs than you allowed, and not when new runs would be mixed with others')
    .addFunctionBranch('begin', 'Say how many runs there will be', begin, 'And whether they are enough to tell a difference from luck')
    .addFunctionBranch('refuse', 'Say why not', (scope) => scope.$break(scope.whyNot), 'Nothing was asked and nothing was spent')
    .end()
    .addParallelForEach('Make every run that is missing', 'each', { items: (scope) => scope.missing as Wanted[], branch: oneRun(make), maxBranches: Math.max(toMake, 1), into: 'came', failFast: true, concurrency: 1 }, 'The versions take turns for every question')
    .addFunction('Say what came of it', end, 'end', 'A run that failed is saved like any other')
    .build();
}
