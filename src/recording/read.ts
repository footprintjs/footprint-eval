import type { RecordedEvent, Recording, RefusedWhy, SavedRun } from './types.js';

/** The marker `persistRecording` writes. Copied, not imported: a file outlives the version that wrote it. */
export const FORMAT = 'agentfootprint.recording.v1';

type Bag = Readonly<Record<string, unknown>>;
const isBag = (value: unknown): value is Bag => typeof value === 'object' && value !== null && !Array.isArray(value);
const bag = (value: unknown): Bag => (isBag(value) ? value : {});
const text = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined);
const isEvent = (value: unknown): value is RecordedEvent => isBag(value) && typeof value['type'] === 'string';
const depth = (event: RecordedEvent): number => event.meta?.subflowPath?.length ?? 0;

/** The outermost events of one kind: an agent used as a tool records its own, deeper down. */
function outermost(events: readonly RecordedEvent[], type: string): readonly RecordedEvent[] {
  const all = events.filter((event) => event.type === type);
  const top = Math.min(...all.map(depth));
  return all.filter((event) => depth(event) === top);
}

/** One parsed file from `persistRecording`, read as the facts an evaluation needs, or the reason it cannot be. */
export function readRecording(file: unknown): SavedRun | RefusedWhy {
  if (!isBag(file) || !isBag(file['recording'])) return 'not a saved recording';
  if (file['format'] !== FORMAT) return 'a recording format this version does not know';
  const events = file['recording']['events'];
  const run = bag(file['run']);
  const id = text(run['runId']);
  if (id === undefined || !Array.isArray(events) || !events.every(isEvent)) return 'not a saved recording';

  const starts = outermost(events, 'agentfootprint.agent.turn_start');
  const ends = outermost(events, 'agentfootprint.agent.turn_end');
  const composed = events.some((event) => event.type === 'agentfootprint.composition.enter' && depth(event) === 0);
  if (composed || starts.length > 1 || ends.length > 1) return 'more than one agent or turn answered';
  const question = text(bag(starts[0]?.payload)['userPrompt']);
  if (question === undefined) return 'no question is recorded';

  const answer = text(bag(ends[0]?.payload)['finalContent']);
  return {
    id,
    question,
    ...(answer !== undefined && { answer }),
    whole: run['complete'] === true && run['droppedEvents'] === 0,
    failed: events.some((event) => event.type === 'agentfootprint.error.fatal'),
    toolsUsed: toolsUsed(events),
    recording: file['recording'] as unknown as Recording,
  };
}

function toolsUsed(events: readonly RecordedEvent[]): readonly string[] {
  const nameOf = new Map<unknown, string>();
  const used = new Set<string>();
  for (const { type, payload } of events) {
    const { toolCallId, toolName, error } = bag(payload);
    if (type === 'agentfootprint.stream.tool_start' && typeof toolName === 'string') nameOf.set(toolCallId, toolName);
    if (type !== 'agentfootprint.stream.tool_end' || error === true) continue;
    const name = nameOf.get(toolCallId);
    if (name !== undefined) used.add(name);
  }
  return [...used];
}
