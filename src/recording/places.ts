import { flowchartIn } from './outcome.js';
import type { RecordedEvent } from './types.js';

/** AgentFootprint's own steps inside an agent. They are named only when the file hides where its agents are. */
const isInner = (step: string): boolean => step === 'final' || step.startsWith('sf-');
const pathOf = ({ meta }: RecordedEvent): readonly string[] => (Array.isArray(meta?.subflowPath) ? meta.subflowPath : []);

/** Where something happened in a whole flowchart. */
export interface Place {
  /** Which agent or call of a model it was, for example `step-1` or `shop/step-2`. Empty for the flowchart itself, and in a run of one agent. */
  readonly at: string;
  /** The same step by step. For the flowchart itself it is the part of it that lies inside another one. */
  readonly path: readonly string[];
}

const one: Place = { at: '', path: [] };

/** Tells for every event whose it is. In a run of one agent everything is that agent's. */
export function placesIn(events: readonly RecordedEvent[]): (event: RecordedEvent) => Place {
  const flowchart = flowchartIn(events);
  const known = new Set(flowchart?.models?.map(({ at }) => at));
  // A single call of a model is its own flowchart.
  if (flowchart === undefined || known.has('.')) return () => one;
  return (event) => {
    const path = pathOf(event);
    if (flowchart.models === undefined) {
      const inner = path.findIndex(isInner);
      const mine = inner === -1 ? path : path.slice(0, inner);
      return { at: mine.join('/'), path: mine };
    }
    for (let length = path.length; length > 0; length--) {
      const at = path.slice(0, length).join('/');
      if (known.has(at)) return { at, path: path.slice(0, length) };
    }
    // A call that joins the branches is a step of the flowchart itself. Only the name of its step tells it.
    const step = event.meta?.runtimeStageId?.replace(/#\d+$/, '') ?? '';
    return known.has(step) && !event.type.startsWith('agentfootprint.composition.') ? { at: step, path: step.split('/') } : { at: '', path };
  };
}

/** An event, and whose it is in a whole flowchart. */
export interface PlacedEvent extends RecordedEvent {
  readonly at?: string;
}

/** Where an event comes: for every part of the flowchart it lies in, in which round and at which place. */
type Key = readonly (number | string)[];
function compared(one: Key, other: Key): number {
  for (let i = 0; i < Math.min(one.length, other.length); i++) if (one[i] !== other[i]) return one[i]! < other[i]! ? -1 : 1;
  return one.length - other.length;
}

/**
 * The events in an order that is the same in every run. Agents that work side by side are fast or slow by chance, and what they do arrives mixed.
 * Here one comes after the other, in the order of the flowchart. What the flowchart does itself stays where it is, because it waits for all of them: so the rounds of a loop stay apart.
 * A run of one agent is left as it is.
 */
export function inOrder(events: readonly RecordedEvent[]): readonly PlacedEvent[] {
  const flowchart = flowchartIn(events);
  if (flowchart === undefined) return events;
  const placeOf = placesIn(events);
  const { models = [] } = flowchart;
  const ranks = new Map<string, number>();
  for (const [rank, { at }] of models.entries()) {
    const steps = at.split('/');
    for (let length = 1; length <= steps.length; length++) { const part = steps.slice(0, length).join('/'); if (!ranks.has(part)) ranks.set(part, rank); }
  }
  const rounds = new Map<string, number>();
  const keyed = events.map((event) => {
    const { at, path } = placeOf(event);
    const key: (number | string)[] = [];
    let part = '';
    for (const step of path) {
      const inside = part === '' ? step : `${part}/${step}`;
      key.push(rounds.get(part) ?? 0, ranks.get(inside) ?? models.length, step);
      part = inside;
    }
    // What a part does itself ends one round and begins the next.
    const round = (rounds.get(part) ?? 0) + 1;
    rounds.set(part, round + 1);
    return { key: [...key, round], event: at === '' ? event : { ...event, at } };
  });
  return keyed.sort((a, b) => compared(a.key, b.key)).map(({ event }) => event);
}
