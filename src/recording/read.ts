import { finalText } from './answer.js';
import { toolsThatWorked } from './tools.js';
import type { RecordedEvent, Recording, RefusedWhy, SavedRun } from './types.js';

/** The marker `persistRecording` writes. Copied, not imported: a file outlives the version that wrote it. */
export const FORMAT = 'agentfootprint.recording.v1';

type Bag = Readonly<Record<string, unknown>>;
const isBag = (value: unknown): value is Bag => typeof value === 'object' && value !== null && !Array.isArray(value);
const bag = (value: unknown): Bag => (isBag(value) ? value : {});
const text = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined);
const isEvent = (value: unknown): value is RecordedEvent => isBag(value) && typeof value['type'] === 'string';

/** One parsed file from `persistRecording`, read as the facts an evaluation needs, or the reason it cannot be. */
export function readRecording(file: unknown): SavedRun | RefusedWhy {
  if (!isBag(file) || !isBag(file['recording'])) return 'not a saved recording';
  if (file['format'] !== FORMAT) return 'a recording format this version does not know';
  const { events, snapshot } = file['recording'];
  const run = bag(file['run']);
  const id = text(run['runId']);
  if (id === undefined || !Array.isArray(events) || !events.every(isEvent)) return 'not a saved recording';

  const of = (type: string): readonly RecordedEvent[] => events.filter((event) => event.type === `agentfootprint.${type}`);
  const [starts, ends] = [of('agent.turn_start'), of('agent.turn_end')];
  const composed = of('composition.enter').some(({ meta }) => (meta?.subflowPath?.length ?? 0) === 0);
  if (composed || starts.length > 1 || ends.length > 1) return 'more than one agent or turn answered';
  const question = text(bag(starts[0]?.payload)['userPrompt']);
  if (question === undefined) return 'no question is recorded';

  const end = bag(ends[0]?.payload);
  return {
    id,
    question,
    ...finalText(text(end['finalContent']), text(bag(bag(snapshot)['sharedState'])['llmLatestContent'])),
    whole: run['complete'] === true && run['droppedEvents'] === 0,
    failed: of('error.fatal').length > 0,
    stoppedEarly: end['stoppedEarly'] !== undefined,
    toolsUsed: toolsThatWorked(events),
    recording: file['recording'] as unknown as Recording,
  };
}
