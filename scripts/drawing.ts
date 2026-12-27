/** Turns a flowchart into the part of a README that shows it. */
import { describeChart, type RunnableFlowChart } from 'footprintjs';

/** More ways out than this do not fit beside each other, so the drawing goes from left to right, and they stand below each other. */
const beside = 2;
function direction(mermaid: string): 'TD' | 'LR' {
  const from = [...mermaid.matchAll(/^(\w+) --> /gm)].map(([, step]) => step);
  return from.some((step) => from.filter((one) => one === step).length > beside) ? 'LR' : 'TD';
}

type Step = RunnableFlowChart['buildTimeStructure'];
/** The steps at which a run stops until somebody lets it go on. */
const pausesIn = (step: Step | undefined): readonly string[] => (step === undefined ? [] : [...(step.isPausable === true ? [step.id] : []), ...(step.children ?? []).flatMap(pausesIn), ...pausesIn(step.next)]);

/** One flowchart: a title, its drawing, and what every step does, in the words the steps carry in the code. */
export function drawn(title: string, chart: RunnableFlowChart): string {
  const [, ...lines] = describeChart(chart).trim().split('\n');
  const text = lines.join('\n');
  const names = new Map([...text.matchAll(/^- \*\*(.*)\*\* \(`([^`]*)`/gm)].map(([, name, id]) => [id, name]));
  const nameOf = (id: string): string => `**${names.get(id) ?? id}**`;
  const pauses = pausesIn(chart.buildTimeStructure);
  return `### ${title}\n${text}`
    .replace('flowchart TD', `flowchart ${direction(text)}`)
    // GitHub draws nothing when a step has an id like `call` or `end`, which are commands there. With this in front, none can be one.
    .replace(/^(\w+)\[/gm, 'step_$1[')
    .replace(/^(\w+) --> (\w+)$/gm, 'step_$1 --> step_$2')
    .replace('\n## Stages\n', '\nWhat every step does:\n')
    .replace('\n## Subflow mounts\n', '\nSteps that are a flowchart of their own:\n')
    .replace('\n## Loops\n', '\nSteps that go back:\n')
    .replace(/^- `([^`]*)` → `([^`]*)`$/gm, (_, from: string, to: string) => `- ${nameOf(from)} goes back to ${nameOf(to)}`)
    // The rest of the line is for people who know footprintjs: the id, the kind, and where an inner flowchart starts.
    .replace(/^(- \*\*.*\*\*) \(`[^`]*`, (lazy|eager).*$/gm, (_, step: string, kind: string) => step + (kind === 'lazy' ? ', loaded only when it is needed' : ''))
    .replace(/^(- \*\*.*\*\*) \(`([^`]*)`, [^)]*\) — (.*)$/gm, (_, step: string, id: string, says: string) => `${step}: ${says}.${pauses.includes(id) ? ' The run pauses here until somebody lets it go on.' : ''}`);
}
