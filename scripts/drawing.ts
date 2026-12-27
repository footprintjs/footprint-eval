/** Turns the flowcharts of a folder into the part of its README that nobody writes by hand. */
import { describeChart, type RunnableFlowChart } from 'footprintjs';

const [start, end] = ['<!-- Made from the code by `npm run readmes`. Do not edit. -->', '<!-- Until here. -->'];

/** More ways out than this do not fit beside each other, so the drawing goes from left to right, and they stand below each other. */
const beside = 2;
function direction(mermaid: string): 'TD' | 'LR' {
  const from = [...mermaid.matchAll(/^(\w+) --> /gm)].map(([, step]) => step);
  return from.some((step) => from.filter((one) => one === step).length > beside) ? 'LR' : 'TD';
}

/** One flowchart: a title, its drawing, and what every step does, in the words the steps carry in the code. */
export function drawn(title: string, chart: RunnableFlowChart): string {
  const [, ...lines] = describeChart(chart).trim().split('\n');
  const text = lines.join('\n');
  return `### ${title}\n${text}`
    .replace('flowchart TD', `flowchart ${direction(text)}`)
    // GitHub draws nothing when a step has an id like `call` or `end`, which are commands there. With this in front, none can be one.
    .replace(/^(\w+)\[/gm, 'step_$1[')
    .replace(/^(\w+) --> (\w+)$/gm, 'step_$1 --> step_$2')
    .replace('\n## Stages\n', '\nWhat every step does:\n')
    .replace('\n## Subflow mounts\n', '\nSteps that are a flowchart of their own:\n')
    // The rest of the line is for people who know footprintjs: the id, the kind, and where an inner flowchart starts.
    .replace(/^(- \*\*.*\*\*) \(`[^`]*`, (lazy|eager).*$/gm, (_, step: string, kind: string) => step + (kind === 'lazy' ? ', loaded only when it is needed' : ''))
    .replace(/^(- \*\*.*\*\*) \(`[^`]*`, [^)]*\) — (.*)$/gm, '$1: $2.');
}

/** The README with its flowcharts drawn anew. What a person wrote above and below stays as it is. */
export function redrawn(readme: string, charts: Readonly<Record<string, RunnableFlowChart>>): string {
  const part = [start, '## Its flowcharts', ...Object.entries(charts).map(([title, chart]) => drawn(title, chart)), end].join('\n\n');
  const [from, to] = [readme.indexOf(start), readme.indexOf(end)];
  return from < 0 || to < from ? `${readme.trimEnd()}\n\n${part}\n` : `${readme.slice(0, from)}${part}${readme.slice(to + end.length)}`;
}
