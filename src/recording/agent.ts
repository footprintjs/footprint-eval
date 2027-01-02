import { finalText } from './answer.js';
import { bag } from './bag.js';
import { noOutcome } from './outcome.js';
import type { RecordedEvent, Recording, RefusedWhy, SavedRun } from './types.js';

const text = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined);
const isInside = ({ meta }: RecordedEvent): boolean => (meta?.subflowPath?.length ?? 0) > 0;

/** What one agent was asked and what it answered, or the reason why that cannot be judged. `isCut`: the file lost its first events. Then nobody knows what started it. */
export function readAgent({ events, snapshot }: Recording, isCut: boolean): Pick<SavedRun, 'question' | 'answer' | 'ownWords' | 'failed' | 'stoppedEarly'> | RefusedWhy {
  const of = (type: string): readonly RecordedEvent[] => events.filter((event) => event.type === `agentfootprint.${type}`);
  const [starts, ends] = [of('agent.turn_start'), of('agent.turn_end')];
  const isComposed = of('composition.enter').some((one) => !isInside(one)) || (starts.length > 0 && starts.every(isInside));
  const isNoAgent = !isCut && of('agent.run_configured').length + starts.length === 0 && of('stream.llm_start').length > 0;
  if (isComposed || isNoAgent) return noOutcome;
  if (starts.length > 1 || ends.length > 1) return 'more than one agent or turn answered';
  const question = text(bag(starts[0]?.payload)['userPrompt']);
  if (question === undefined) return 'no question is recorded';
  const { finalContent, stoppedEarly } = bag(ends[0]?.payload);
  return {
    question,
    ...finalText(text(finalContent), text(bag(bag(snapshot)['sharedState'])['llmLatestContent'])),
    failed: of('error.fatal').length > 0,
    stoppedEarly: stoppedEarly !== undefined,
  };
}
