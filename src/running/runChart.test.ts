import { flowChart } from 'footprintjs';
import { expect, it } from 'vitest';

import { runChart } from './index.js';

const inner = flowChart<{ b: number }>('Inner', (scope) => { scope.b = 2; }, 'in').build();
const chart = flowChart<{ a: number; b: number }>('Outer', (scope) => { scope.a = 1; }, 'out').addSubFlowChartNext('sub', inner, 'Sub', { outputMapper: ({ b }) => ({ b }) }).build();

it('gives back what the flowchart ended with', async () => expect((await runChart<{ a: number; b: number }>(chart)).state).toMatchObject({ a: 1, b: 2 }));
it('calls a step by its name, also when it has a description, so the story and the drawing say the same', async () => {
  const described = flowChart('First', () => undefined, 'a', { description: 'Because' }).addSubFlowChartNext('sub', flowChart('Within', () => undefined, 'b', { description: 'Because' }).build(), 'Inner').addFunction('Last', () => undefined, 'c', 'Because').build();
  const story = (await runChart(described)).tell('').join('\n');
  for (const words of ['Stage 1: The process began with First.', 'Entering the Inner subflow.', 'Within.', 'Next, it moved on to Last.']) expect(story).toContain(words);
  expect(story).not.toContain('Because');
});
it('tells the whole story, or that of one part, without the name of the part before every step', async () => {
  const { tell } = await runChart(chart);
  expect(tell('').join()).toMatch(/Outer.*a = 1.*Inner.*b = 2/);
  expect(tell('sub/').join()).toMatch(/Inner.*b = 2/);
  expect(tell('sub/').join()).not.toMatch(/Outer|sub\//);
});
