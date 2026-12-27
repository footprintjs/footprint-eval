/** The READMEs show the flowcharts as they are built, so they cannot go stale. */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { describeChart, flowChart } from 'footprintjs';
import { describe, expect, it, vi } from 'vitest';

import { drawn, redrawn } from '../scripts/drawing.js';
import { flowcharts } from '../scripts/flowcharts.js';

const src = join(import.meta.dirname, '..', 'src');

describe.each(Object.entries(flowcharts))('%s', (folder, charts) => {
  it('has a README that shows its flowcharts as they are now', () => {
    const readme = readFileSync(join(src, folder, 'README.md'), 'utf8');
    expect(readme, 'A flowchart changed. Run: npm run readmes').toBe(redrawn(readme, charts));
  });
  it.each(Object.entries(charts))('says what every step does: %s', (_, chart) => {
    // An inner flowchart that is loaded later cannot carry words. It has a drawing of its own.
    expect(describeChart(chart).split('\n').filter((line) => line.endsWith('No description.') && !line.includes('`, lazy)'))).toEqual([]);
  });
});

it.each(Object.keys(flowcharts))('has only drawings that GitHub can draw: %s', (folder) => {
  // `call --> read` is an error there, because `call` is a command. An id that starts with `step_` never is one.
  const drawings = [...readFileSync(join(src, folder, 'README.md'), 'utf8').matchAll(/```mermaid\n([^]*?)```/g)].map(([, drawing = '']) => drawing.trim().split('\n'));
  expect(drawings.length).toBeGreaterThan(0);
  for (const [first, ...lines] of drawings) {
    expect(first).toMatch(/^flowchart (TD|LR)$/);
    for (const line of lines) expect(line).toMatch(/^step_\w+(\["[^"]+"\]| --> step_\w+)$/);
  }
});

it('leaves out no flowchart', () => {
  const built = readdirSync(src, { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith('.ts') && !name.endsWith('.test.ts'))
    .flatMap((name) => [...readFileSync(join(src, name), 'utf8').matchAll(/\bflowChart\w*\s*(<[^()]*>)?\(/g)].map(() => name.split(/[\\/]/)[0]!));
  expect(built.sort()).toEqual(Object.entries(flowcharts).flatMap(([folder, charts]) => Object.keys(charts).map(() => folder)).sort());
});

it('shows in the guide what the example really prints', async () => {
  const printed = vi.spyOn(console, 'log').mockImplementation(() => undefined);
  await import('../examples/patterns.js');
  const text = String(printed.mock.calls.at(-1)?.[0]);
  printed.mockRestore();
  expect(readFileSync(join(src, '..', 'README.md'), 'utf8')).toContain(`\`\`\`text\n${text}\n\`\`\``);
});

describe('a drawing', () => {
  const inner = flowChart('Inside', () => undefined, 'inside', { description: 'Deep down' }).build();
  const chart = (last: string) => flowChart('First', () => undefined, 'first', { description: 'Says why' }).addSubFlowChartNext('in', inner, 'Another one').addFunction(last, () => undefined, 'last', 'Says more').build();
  it('names every step, says what it does, and leaves out what only footprintjs needs', () => {
    expect(drawn('A title', chart('Last'))).toBe(`### A title

\`\`\`mermaid
flowchart TD
step_first["First"]
step_first --> step_in
step_in["Another one"]
step_in --> step_last
step_last["Last"]
\`\`\`

What every step does:

- **First**: Says why.
- **Last**: Says more.

Steps that are a flowchart of their own:

- **Another one**`);
  });
  it('goes from left to right when a step has many ways out, because they would be too small beside each other', () => {
    const ways = (count: number) => Array.from({ length: count }, (_, at) => at).reduce((list, at) => list.addFunctionBranch(`way${String(at)}`, 'A way', () => undefined, 'Goes'), flowChart('First', () => undefined, 'first').addDeciderFunction('Which?', () => 'way0', 'which')).end().build();
    expect(drawn('Two', ways(2))).toContain('flowchart TD');
    expect(drawn('Three', ways(3))).toContain('flowchart LR');
  });
  it('is put below what a person wrote the first time, and into its own place after that', () => {
    const first = redrawn('# folder\n\nBy a person.\n', { One: chart('Last') });
    expect(first).toMatch(/^# folder\n\nBy a person\.\n\n<!-- /);
    expect(redrawn(first, { One: chart('Last') })).toBe(first);
    const [before, after] = [`${first}\nAlso by a person.\n`, redrawn(`${first}\nAlso by a person.\n`, { One: chart('Changed') })];
    expect(after).not.toBe(before);
    expect(after).toBe(before.replaceAll('Last', 'Changed'));
  });
});
