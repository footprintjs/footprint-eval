import { bag, isBag } from './bag.js';

/** One step in a drawing. */
export interface DrawnStep {
  readonly name: string;
  /** The name of the step that it lies in. Absent at the top. */
  readonly inside?: string;
  /** What the flowchart says that it does. */
  readonly description?: string;
}

/** All steps in the drawing of a flowchart that AgentFootprint saves with a run, in its order. Without recursion, because a long flowchart lies as deep as it is long. */
export function stepsIn(drawing: unknown): readonly DrawnStep[] {
  const steps: DrawnStep[] = [];
  for (const open: (readonly [unknown, string | undefined])[] = [[drawing, undefined]]; open.length > 0; ) {
    const [one, inside] = open.pop()!;
    if (!isBag(one)) continue;
    const { id, name: title, description, children, subflowStructure, next } = bag(one);
    // A damaged file can hold anything here, also something that cannot be made into a text.
    const name = [id, title].find((some) => typeof some === 'string') ?? 'a step without a name';
    steps.push({ name, ...(inside !== undefined && { inside }), ...(typeof description === 'string' && { description }) });
    // The last one is looked at first: what lies inside a step comes before the step after it.
    open.push([next, inside], [subflowStructure, name]);
    if (Array.isArray(children)) for (let at = children.length - 1; at >= 0; at--) open.push([children[at], inside]);
  }
  return steps;
}
