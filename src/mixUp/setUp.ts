import { keyIn } from '../difference/index.js';
import { bag, type SavedRun } from '../recording/index.js';
import { stepsIn } from './drawing.js';
import { added, datesIn, systemText } from './fields.js';
import { leavesOf } from './leaves.js';
import { masked } from './masked.js';
import type { SetUp } from './types.js';

/** Who writes the system text. `.system()` and `.steering()` do so for every question. An instruction or a fact may have a condition. What a skill or a memory adds depends on what is stored, and is not compared. */
const writers: Readonly<Record<string, readonly unknown[]>> = { [systemText]: ['base', 'steering'], [added]: ['instructions', 'fact'] };
const text = (value: unknown): string => (typeof value === 'string' ? value : '');

/**
 * Reads out of one file how its agent was built.
 * AgentFootprint's own description at the start holds neither the system text nor the tools nor the temperature. Those are taken from what the first call of the model was given.
 */
export function setUpOf({ recording, madeWith }: SavedRun): SetUp {
  const events = recording.events.map(({ type, payload }) => ({ type: type.replace(/^agentfootprint\./, ''), is: bag(payload) }));
  const start = events.find(({ type }) => type === 'agent.run_configured')?.is;
  const first = events.findIndex(({ type }) => type === 'stream.llm_start');
  const given = events.slice(0, first + 1).filter(({ type }) => type === 'context.injected').map(({ is }) => is);
  const texts = Object.entries(writers).flatMap(([path, sources]) => {
    const whole = masked(given.filter(({ slot, source }) => slot === 'system-prompt' && sources.includes(source)).map(({ rawContent }) => text(rawContent)).join('\n'));
    return [[path, whole.text], [datesIn(path), whole.taken]].flatMap(([name, value]) => (value === '' ? [] : [[name!, JSON.stringify(value)] as const]));
  });
  const tools = given.filter(({ slot, source }) => slot === 'tools' && source === 'registry').map(({ sourceId, rawContent }) => [keyIn('tools', text(sourceId)), JSON.stringify(text(rawContent).replace(`${text(sourceId)}: `, ''))] as const);
  const steps = stepsIn(recording.structure);
  const limit = bag(bag(recording.snapshot)['sharedState'])['maxIterations'];
  return {
    ...(start !== undefined && { start: new Map(leavesOf(start)) }),
    ...(first !== -1 && { 'first call': new Map([...texts, ...tools, ...leavesOf({ temperature: events[first]!.is['temperature'] })]) }),
    ...(steps.length > 0 && { steps: new Map([['steps', JSON.stringify(steps.join(' > '))]]) }),
    ...(limit !== undefined && { limit: new Map(leavesOf({ maxIterations: limit })) }),
    ...(madeWith !== undefined && { 'made with': new Map(leavesOf(madeWith)) }),
  };
}
