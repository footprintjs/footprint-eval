import type { SavedRun } from '../recording/index.js';

/** Paid work that a recording mentions without a step for it. */
export interface Unseen {
  /** Calls of a model that are not among the steps. Absent when it is not recorded how many there were. */
  readonly calls?: number;
  /** Why the tokens and the cost of the run are not known. */
  readonly why: readonly string[];
}

type Bag = Readonly<Record<string, unknown>>;
const bagOf = (value: unknown): Bag => (typeof value === 'object' && value !== null ? (value as Bag) : {});
const listOf = (value: unknown): readonly Bag[] => (Array.isArray(value) ? value.map(bagOf) : []);

/** AgentFootprint's own ways to choose a skill. Counting words and comparing meanings ask no model that writes. */
const ownChooser = /^(keyword|embedding|llm-classifier)$/;
const classifier = /^classifier(:|$)/;
/** And its own ways to shorten a conversation. Only the last one asks a model. */
const ownWindow = /^(sliding-window|token-budget|summarize-oldest)$/;

/** Did a model write a summary of the conversation, or try to? It was asked all the same when it broke down, or when its answer had no token counts. */
const isSummary = ({ summarizerTokens, refusals }: Bag): boolean => summarizerTokens !== undefined || listOf(refusals).some(({ reason }) => reason === 'summarizer-failed');

/** AgentFootprint can draw facts out of a conversation for a memory. That may ask a model or follow fixed rules, and the recording does not say which. */
const isDrawn = (snapshot: Bag): boolean =>
  listOf(Object.values(bagOf(snapshot['subflowResults'])))
    .flatMap(({ treeContext }) => listOf(bagOf(treeContext)['history']))
    .some(({ stageId }) => typeof stageId === 'string' && /(^|\/)sf-memory-write-[^/]+\/extract-(facts|beats)$/.test(stageId));

/** Finds what AgentFootprint asked for itself without a step for it. A price per token would not fit a classifier, so its cost is never known. */
export function unseenIn({ recording }: SavedRun): Unseen {
  // An event stays, whatever happens later. The state of a run can miss what happened before it waited for a person, or in the round in which it broke off.
  const eventsOf = (...types: readonly string[]): readonly Bag[] => recording.events.filter(({ type }) => types.some((one) => type === `agentfootprint.${one}`)).map(({ payload }) => bagOf(payload));
  const snapshot = bagOf(recording.snapshot);
  const state = bagOf(snapshot['sharedState']);
  const agent = eventsOf('agent.run_configured')[0] ?? {};
  const routed = eventsOf('skill.turn_routed');
  const choosers = [...routed.map(({ scorer }) => scorer), state['entryScorer']].filter((one) => one !== undefined).map(String);
  // A chooser that broke down leaves only its stage, and not even that when the agent waited for a person later.
  const isSilent = state['entryScorer'] === undefined;
  const brokeDown = isSilent && listOf(snapshot['commitLog']).some(({ stageId }) => stageId === 'pick-entry');
  const isForgotten = isSilent && routed.length === 0 && agent['skillGraph'] !== undefined && eventsOf('pause.resume').length > 0;
  const isLost = eventsOf('agent.turn_end').length === 0 && agent['reactMode'] === 'dynamic-whole-pass' && agent['window'] !== undefined;
  const calls = listOf(state['compactions']).filter(isSummary).length;

  const uncounted: readonly (readonly [boolean, string])[] = [
    [isDrawn(snapshot), 'facts were drawn out for a memory, and it is not recorded whether a model was paid for that'],
    [listOf(agent['memories']).some(({ strategy }) => strategy === undefined), 'the agent has a memory of your own, and it is not recorded whether a model was paid for that'],
    [agent['window'] !== undefined && !ownWindow.test(String(agent['window'])), 'the conversation is shortened in a way of your own, and it is not recorded whether a model was paid for that'],
    [isLost, 'the agent shortens long conversations, and the round in which it broke off is not recorded'],
    [routed.some(({ scorer, decider }) => scorer === 'llm-classifier' || decider !== undefined), 'a model was asked which skill fits, and it is not recorded how often'],
    [choosers.some((one) => !ownChooser.test(one) && !classifier.test(one)) || brokeDown, 'a skill was chosen in a way of your own, or that broke down, and it is not recorded whether a model was paid for that'],
    [isForgotten, 'the agent waited for a person, and how its skill was chosen before that is not recorded'],
  ];
  const counted: readonly (readonly [boolean, string])[] = [
    [calls > 0, 'a summary of the conversation was asked for, and its tokens are not among the steps'],
    [choosers.some((one) => classifier.test(one)), 'a classifier was asked which skill fits, and its cost is not known'],
    [eventsOf('tool_choice.picked', 'tool_choice.failed').length > 0, 'a classifier was asked which tool fits, and its cost is not known'],
    [eventsOf('findings.judged', 'findings.judge_failed').length > 0, 'a classifier judged what the tools gave, and its cost is not known'],
  ];
  const whyOf = (found: typeof counted): readonly string[] => found.flatMap(([is, why]) => (is ? [why] : []));
  return { ...(whyOf(uncounted).length === 0 && { calls }), why: [...whyOf(uncounted), ...whyOf(counted)] };
}
