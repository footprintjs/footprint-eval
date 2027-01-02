import { bag, isBag } from '../recording/index.js';

/** The names of all steps in the drawing of a flowchart that AgentFootprint saves with a run, in its order. Without recursion, because a long flowchart lies as deep as it is long. */
export function stepsIn(drawing: unknown): readonly string[] {
  const names: string[] = [];
  for (const open: unknown[] = [drawing]; open.length > 0; ) {
    const one = open.pop();
    if (!isBag(one)) continue;
    const { id, name, children, subflowStructure, next } = bag(one);
    // A damaged file can hold anything here, also something that cannot be made into a text.
    names.push([id, name].find((some) => typeof some === 'string') ?? 'a step without a name');
    // The last one is looked at first: what lies inside a step comes before the step after it.
    open.push(next, subflowStructure);
    if (Array.isArray(children)) for (let at = children.length - 1; at >= 0; at--) open.push(children[at]);
  }
  return names;
}
