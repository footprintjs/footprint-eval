import { bag, isBag } from '../recording/index.js';

/** The names of all steps in the drawing of a flowchart that AgentFootprint saves with a run, in its order. Without recursion, because a long flowchart lies as deep as it is long. */
export function stepsIn(drawing: unknown): readonly string[] {
  const names: string[] = [];
  for (const open: unknown[] = [drawing]; open.length > 0; ) {
    const one = open.pop();
    if (!isBag(one)) continue;
    const { id, name, children, subflowStructure, next } = bag(one);
    names.push(String(id ?? name));
    // The last one is looked at first: what lies inside a step comes before the step after it.
    open.push(next, subflowStructure, ...(Array.isArray(children) ? [...children].reverse() : []));
  }
  return names;
}
