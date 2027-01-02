import { named } from '../difference/index.js';
import { inOrder, isBag, stepsIn, workersIn, type Flowchart, type RecordedEvent, type SavedRun } from '../recording/index.js';
import { firstCallIn } from './firstCall.js';
import { leavesOf } from './leaves.js';
import { inPlace, type Part, type SetUp } from './types.js';

type Leaves = readonly (readonly [string, string])[];
/** The one way to make a fingerprint that this library knows. Another one would differ for the same flowchart. */
const knownDigest = 'agentfootprint.chart-structure.v1';
const llmStart = 'agentfootprint.stream.llm_start';

/** What a whole flowchart says about itself. AgentFootprint gives one that has no version of its own that of itself, and that says nothing about yours. */
function described({ id, name, version, models }: Flowchart, madeWith: SavedRun['madeWith']): Leaves {
  // A file that hides its models hides the rest too.
  if (models === undefined) return [];
  const own = version === madeWith?.['agentfootprintVersion'] ? undefined : version;
  return [...leavesOf({ flowchart: { id, name, version: own } }), ...models.flatMap(({ at, ...model }) => leavesOf(model).map(([path, value]) => [inPlace(path, at === '.' ? '' : named(at)), value] as const))];
}

/** The events of every agent and call inside, up to and with the first time its model was asked. One that was not asked is not here. */
function firstCalls(events: readonly RecordedEvent[]): ReadonlyMap<string, readonly RecordedEvent[]> {
  const all = new Map<string, RecordedEvent[]>();
  const done = new Set<string>();
  for (const { at = '', ...event } of inOrder(events)) {
    if (done.has(at)) continue;
    all.set(at, [...(all.get(at) ?? []), event]);
    if (event.type === llmStart) done.add(at);
  }
  return new Map([...all].filter(([at]) => done.has(at)));
}

/**
 * Reads out of one file how its agent, or every agent in its flowchart, was built.
 * AgentFootprint's own description holds neither the system text nor the tools nor the temperature. Those are taken from what the first call of the model was given.
 */
export function setUpOf({ recording, flowchart, madeWith }: SavedRun): SetUp {
  const start = recording.events.find(({ type }) => type === 'agentfootprint.agent.run_configured')?.payload;
  const about = flowchart ? described(flowchart, madeWith) : isBag(start) ? leavesOf(start) : [];
  const steps = stepsIn(recording.structure).map(({ name }) => name);
  const shape: Leaves = [...(steps.length > 0 ? [['steps', JSON.stringify(steps.join(' > '))] as const] : []), ...(flowchart?.digestOf === knownDigest && flowchart.digest !== undefined ? [['fingerprint of the flowchart', JSON.stringify(flowchart.digest)] as const] : [])];
  const found: readonly (readonly [Part, Leaves])[] = [
    ['start', about],
    ...[...firstCalls(recording.events)].map(([at, events]) => [inPlace('first call', at), firstCallIn(events).map(([path, value]) => [inPlace(path, at && named(at)), value] as const)] as const),
    ['steps', shape],
    ...workersIn(recording).map(({ at, state: { maxIterations } }) => [inPlace('limit', at), leavesOf({ maxIterations }).map(([path, value]) => [inPlace(path, at && named(at)), value] as const)] as const),
    ['made with', madeWith === undefined ? [] : leavesOf(madeWith)],
  ];
  // Without a word about it a part is not known. Only a call that was given nothing is known all the same.
  return Object.fromEntries(found.filter(([part, leaves]) => leaves.length > 0 || part.startsWith('first call')).map(([part, leaves]) => [part, new Map(leaves)]));
}
