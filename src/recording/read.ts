import { readAgent } from './agent.js';
import { bag, isBag } from './bag.js';
import { outcomeEvent, readOutcome } from './outcome.js';
import { readTalk, TALK_FORMAT } from './talkFile.js';
import { toolsThatWorked } from './tools.js';
import type { RecordedEvent, Recording, RefusedWhy, SavedRun } from './types.js';

/** The marker `persistRecording` writes. Copied, not imported: a file outlives the version that wrote it. */
export const FORMAT = 'agentfootprint.recording.v1';

const isEvent = (value: unknown): value is RecordedEvent => isBag(value) && typeof value['type'] === 'string';

/** Is this only what came after a person had answered? Then nobody knows what was done before. */
function isSecondHalf(events: readonly RecordedEvent[]): boolean {
  const at = (type: string): number => events.findIndex((event) => event.type === `agentfootprint.pause.${type}`);
  return at('resume') !== -1 && (at('request') === -1 || at('request') > at('resume'));
}

/** One parsed file from `persistRecording`, read as the facts an evaluation needs, or the reason it cannot be. */
export function readRecording(file: unknown): SavedRun | RefusedWhy {
  if (isBag(file) && file['format'] === TALK_FORMAT) return readTalk(file, readRecording);
  if (!isBag(file) || !isBag(file['recording'])) return 'not a saved recording';
  if (file['format'] !== FORMAT) return 'a recording format this version does not know';
  const { events } = file['recording'];
  const { runId: id, complete, droppedEvents } = bag(file['run']);
  if (typeof id !== 'string' || !Array.isArray(events) || !events.every(isEvent)) return 'not a saved recording';
  const recording = file['recording'] as unknown as Recording;
  const isFlowchart = events.some(({ type }) => type === outcomeEvent);
  const said = isFlowchart ? readOutcome(events) : readAgent(recording, droppedEvents !== 0);
  if (typeof said === 'string') return said;
  return {
    id,
    ...said,
    whole: complete === true && droppedEvents === 0 && !(isFlowchart && isSecondHalf(events)),
    toolsUsed: toolsThatWorked(events),
    ...(isBag(file['producer']) && { madeWith: file['producer'] }),
    recording,
  };
}
