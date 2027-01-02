import { bag, stepsIn, type SavedRun } from '../recording/index.js';

/** What the agents of a run were built with, as far as it can ask a model that no step shows. */
export interface Builds {
  readonly hasOwnMemory: boolean;
  readonly hasOwnWindow: boolean;
  readonly hasSkills: boolean;
  /** When the run breaks off, what happened in its last round may not be recorded. */
  readonly canLoseARound: boolean;
}

/** AgentFootprint's own ways to shorten a conversation. Only the last one asks a model. */
const isItsWindow = (name: unknown): boolean => /^(sliding-window|token-budget|summarize-oldest)$/.test(String(name));
/** The step that does so names the way in its description. */
const wayOf = (description = ''): string | undefined => /^Apply the '(.+)' window strategy/.exec(description)?.[1];
const isMemory = /^sf-memory-(read|write)-/;
/** With one of these steps its own memories begin. */
const itsFirstStep = /^(load-(recent|facts|facts-for-extract|relevant|snapshot|all)|extract-(facts|beats)|embed-messages|write-(messages|snapshot))$/;

/** An agent says at the start how it was built. One inside a whole flowchart does not, so there the drawing is asked. What it does not tell counts as your own. */
export function buildsIn({ flowchart, recording: { events, structure } }: Pick<SavedRun, 'flowchart' | 'recording'>): Builds {
  if (flowchart === undefined) {
    const { memories, window, skillGraph, reactMode } = bag(events.find(({ type }) => type === 'agentfootprint.agent.run_configured')?.payload);
    return {
      hasOwnMemory: Array.isArray(memories) && memories.some((one) => bag(one)['strategy'] === undefined),
      hasOwnWindow: window !== undefined && !isItsWindow(window),
      hasSkills: skillGraph !== undefined,
      canLoseARound: reactMode === 'dynamic-whole-pass' && window !== undefined,
    };
  }
  const steps = stepsIn(structure);
  // A way back to that step stands in the drawing too, without a description.
  const windows = steps.filter(({ name, description }) => name === 'compact' && description !== undefined);
  return {
    hasOwnMemory: steps.some(({ name, inside = '' }, at) => isMemory.test(inside) && steps[at - 1]?.inside !== inside && steps[at - 1]?.name === inside && !itsFirstStep.test(name)),
    hasOwnWindow: windows.some(({ description }) => !isItsWindow(wayOf(description))),
    hasSkills: false,
    canLoseARound: windows.length > 0,
  };
}
