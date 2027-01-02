import { keyIn } from '../difference/index.js';
import { bag, type SavedRun } from '../recording/index.js';
import { stepsIn } from './drawing.js';
import { dates } from './fields.js';
import { leavesOf } from './leaves.js';
import { masked } from './masked.js';
import type { SetUp } from './types.js';

/** Who adds to the system text: the agent's own parts. What a skill or a memory adds depends on the question or on what is stored. */
const ofTheAgent: readonly unknown[] = ['base', 'steering', 'instructions', 'fact'];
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
  const system = masked(given.filter(({ slot, source }) => slot === 'system-prompt' && ofTheAgent.includes(source)).map(({ rawContent }) => text(rawContent)).join('\n'));
  const tools = given.filter(({ slot, source }) => slot === 'tools' && source === 'registry').map(({ sourceId, rawContent }) => [keyIn('tools', text(sourceId)), JSON.stringify(text(rawContent).replace(`${text(sourceId)}: `, ''))] as const);
  const steps = stepsIn(recording.structure);
  const limit = bag(bag(recording.snapshot)['sharedState'])['maxIterations'];
  return {
    ...(start !== undefined && { start: new Map(leavesOf(start)) }),
    ...(first !== -1 && { 'first call': new Map([...Object.entries({ systemText: system.text, [dates]: system.taken }).flatMap(([path, value]) => (value === '' ? [] : [[path, JSON.stringify(value)] as const])), ...tools, ...leavesOf({ temperature: events[first]!.is['temperature'] })]) }),
    ...(steps.length > 0 && { steps: new Map([['steps', JSON.stringify(steps.join(' > '))]]) }),
    ...(limit !== undefined && { limit: new Map(leavesOf({ maxIterations: limit })) }),
    ...(madeWith !== undefined && { 'made with': new Map(leavesOf(madeWith)) }),
  };
}
