import { keyIn } from '../difference/index.js';
import { bag, type RecordedEvent } from '../recording/index.js';
import { added, datesIn, systemText } from './fields.js';
import { leavesOf } from './leaves.js';
import { masked } from './masked.js';

/** Who writes the system text. `.system()` and `.steering()` do so for every question. An instruction or a fact may have a condition. What a skill or a memory adds depends on what is stored, and is not compared. */
const writers: Readonly<Record<string, readonly unknown[]>> = { [systemText]: ['base', 'steering'], [added]: ['instructions', 'fact'] };
const text = (value: unknown): string => (typeof value === 'string' ? value : '');

/** What the first call of a model was given by whoever built its agent. The last of these events is that call. */
export function firstCallIn(events: readonly RecordedEvent[]): readonly (readonly [string, string])[] {
  const given = events.filter(({ type }) => type === 'agentfootprint.context.injected').map(({ payload }) => bag(payload));
  const texts = Object.entries(writers).flatMap(([path, sources]) => {
    const whole = masked(given.filter(({ slot, source }) => slot === 'system-prompt' && sources.includes(source)).map(({ rawContent }) => text(rawContent)).join('\n'));
    return [[path, whole.text], [datesIn(path), whole.taken]].flatMap(([name, value]) => (value === '' ? [] : [[name!, JSON.stringify(value)] as const]));
  });
  const tools = given.filter(({ slot, source }) => slot === 'tools' && source === 'registry').map(({ sourceId, rawContent }) => [keyIn('tools', text(sourceId)), JSON.stringify(text(rawContent).replace(`${text(sourceId)}: `, ''))] as const);
  return [...texts, ...tools, ...leavesOf({ temperature: bag(events.at(-1)?.payload)['temperature'] })];
}
