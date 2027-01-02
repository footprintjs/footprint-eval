import { bag, isBag, type Bag } from './bag.js';
import { isCount } from './tokens.js';
import type { Flowchart, ModelAt, RecordedEvent, RefusedWhy, SavedRun } from './types.js';

/** What AgentFootprint writes down once at the end of a run that is no agent. Copied, not imported: a file outlives the version that wrote it. */
export const outcomeEvent = 'agentfootprint.runner.outcome';
/** Older files do not have it. */
export const noOutcome = 'a whole flowchart ran and not one agent, and this file does not say what it answered in the end. AgentFootprint saves that since 22.6.0';

const hidden = '[REDACTED]';
const text = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined);
const without = { 'several-ends': 'the flowchart ended in several places at once, so it gave no one answer', 'not-text': 'what the flowchart gave back is no text, so there is no answer to judge' } as const;

function modelsIn(models: readonly unknown[]): readonly ModelAt[] {
  return models.map(bag).flatMap(({ at, model, provider, modelOverrides }) => (typeof at !== 'string' || typeof model !== 'string' ? [] : [{ at, model, ...(typeof provider === 'string' && { provider }), ...(modelOverrides !== undefined && { modelOverrides }) }]));
}

/** Which flowchart ran, as the last event says it. Nothing for a run of one agent. */
export function flowchartIn(events: readonly RecordedEvent[]): Flowchart | undefined {
  const event = events.find(({ type }) => type === outcomeEvent);
  if (event === undefined) return undefined;
  const { chart, models, durationMs, status } = bag(event.payload);
  const { id, name, version, digest, digestOf } = bag(chart);
  const said = Object.fromEntries(Object.entries({ id, name, version, digest, digestOf }).filter(([, value]) => typeof value === 'string'));
  return { ...said, ...(Array.isArray(models) && { models: modelsIn(models) }), ...(isCount(durationMs) && { milliseconds: durationMs }), hasEnded: status === 'completed' };
}

/** The words of the last agent, without the notes that AgentFootprint added below them. The answers of the agents inside are never taken for it. */
function answerIn({ answer, ownAnswer }: Bag): Pick<SavedRun, 'answer' | 'ownWords'> {
  const [whole, own] = [text(answer), text(ownAnswer)];
  if (whole === undefined) return { ownWords: true };
  // Judged, a hidden text would be wrong.
  const isKnown = !whole.includes(hidden) && (ownAnswer === undefined || (own !== undefined && whole.startsWith(own)));
  return isKnown ? { answer: (own ?? whole).trimEnd(), ownWords: true } : { ownWords: false };
}

/** What a whole flowchart was asked and what it answered in the end, or the reason why that cannot be judged. */
export function readOutcome(events: readonly RecordedEvent[]): Pick<SavedRun, 'question' | 'answer' | 'ownWords' | 'failed' | 'stoppedEarly' | 'flowchart'> | RefusedWhy {
  const outcomes = events.filter(({ type }) => type === outcomeEvent);
  const [outcome] = outcomes;
  if (outcome === undefined) return noOutcome;
  if (outcomes.length > 1 || events.some(({ type }) => type === 'agentfootprint.agent.run_configured')) return 'more than one agent or turn answered';
  const said = bag(outcome.payload);
  const { schemaVersion, status, question, answer, noAnswer } = said;
  if (schemaVersion !== 1) return 'a recording format this version does not know';
  const isWhole = status === 'completed' ? typeof answer === 'string' || noAnswer === 'several-ends' || noAnswer === 'not-text' : status === 'paused' || status === 'failed';
  if (!isWhole || (outcome.meta?.subflowPath?.length ?? 0) > 0) return 'not a saved recording';
  if (typeof question !== 'string') return 'no question is recorded';
  if (noAnswer === 'several-ends' || noAnswer === 'not-text') return without[noAnswer];
  return {
    question,
    ...answerIn(said),
    failed: status === 'failed',
    // Whichever agent inside it was stopped, the flowchart did not do all of its work.
    stoppedEarly: events.some(({ type, payload }) => type === 'agentfootprint.agent.turn_end' && isBag(payload) && payload['stoppedEarly'] !== undefined),
    flowchart: flowchartIn(events)!,
  };
}
