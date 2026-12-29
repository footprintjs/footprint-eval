import type { SavedRun } from '../recording/index.js';

/** Paid work that a recording mentions without a step for it. */
export interface Unseen {
  /** Calls of a model that certainly happened. */
  readonly calls: number;
  /** Why the tokens and the cost of the run are not known. */
  readonly why: readonly string[];
}

type Bag = Readonly<Record<string, unknown>>;
const bagOf = (value: unknown): Bag => (typeof value === 'object' && value !== null ? (value as Bag) : {});
const listOf = (value: unknown): readonly Bag[] => (Array.isArray(value) ? value.map(bagOf) : []);

/** AgentFootprint's own ways to choose a skill that need no classifier of yours. Counting words and comparing meanings ask no model that writes, and `llm-classifier` is a step of its own. */
const own = /^(keyword|embedding|llm-classifier)$/;
const classifier = /^classifier(:|$)/;

/** Everything that chose a skill. It stands in an event, or only in the state of the run. When it broke down, only its stage is left, and it may have been paid all the same. */
function choosersIn({ events }: SavedRun['recording'], snapshot: Bag): readonly string[] {
  const routed = events.filter(({ type }) => type === 'agentfootprint.skill.turn_routed').flatMap(({ payload }) => bagOf(payload)['scorer'] ?? []);
  const picked = listOf(snapshot['commitLog']).some(({ stageId }) => stageId === 'pick-entry') ? [bagOf(snapshot['sharedState'])['entryScorer'] ?? 'broke down'] : [];
  return [...routed, ...picked].map(String);
}

/** AgentFootprint can draw facts out of a conversation for a memory. That may ask a model or follow fixed rules, and the recording does not say which. */
const isDrawn = (snapshot: Bag): boolean =>
  listOf(Object.values(bagOf(snapshot['subflowResults'])))
    .flatMap(({ treeContext }) => listOf(bagOf(treeContext)['history']))
    .some(({ stageId }) => typeof stageId === 'string' && /(^|\/)sf-memory-write-[^/]+\/extract-(facts|beats)$/.test(stageId));

/** Finds what AgentFootprint asked for itself and keeps in the state of the run, not among its steps. A price per token would not fit a classifier, so its cost is never known. */
export function unseenIn({ recording }: SavedRun): Unseen {
  const snapshot = bagOf(recording.snapshot);
  const state = bagOf(snapshot['sharedState']);
  // It shortens a long conversation with an extra model call. It keeps its tokens, and does not say which model it was.
  const calls = listOf(state['compactions']).filter(({ summarizerTokens }) => summarizerTokens !== undefined).length;
  const choosers = choosersIn(recording, snapshot);
  const found: readonly (readonly [boolean, string])[] = [
    [calls > 0, 'a summary of the conversation was written, and its tokens are not among the steps'],
    [isDrawn(snapshot), 'facts were drawn out for a memory, and it is not recorded whether a model was paid for that'],
    [choosers.some((one) => !own.test(one) && !classifier.test(one)), 'a skill was chosen in a way of your own, or that broke down, and it is not recorded whether a model was paid for that'],
    [choosers.some((one) => classifier.test(one)), 'a classifier was asked which skill fits, and its cost is not known'],
    [listOf(state['toolChoices']).some(({ source }) => source === 'classifier'), 'a classifier was asked which tool fits, and its cost is not known'],
    [listOf(state['findingsLedger']).some(({ source }) => source === 'judge'), 'a classifier judged what the tools gave, and its cost is not known'],
  ];
  return { calls, why: found.flatMap(([is, why]) => (is ? [why] : [])) };
}
