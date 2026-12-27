import { flowChart } from 'footprintjs';
import { expect, it } from 'vitest';

import { drawn } from '../scripts/drawing.js';

const nothing = () => undefined;

it('names every step, says what it does, and leaves out what only footprintjs needs', () => {
  const inner = flowChart('Inside', nothing, 'inside', { description: 'Deep down' }).build();
  const chart = flowChart('First', nothing, 'first', { description: 'Says why' }).addSubFlowChartNext('in', inner, 'Another one').addFunction('Last', nothing, 'last', 'Says more').build();
  expect(drawn('A title', chart)).toBe(`### A title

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

it('shows a loop and a pause, in the names of the steps', () => {
  const chart = flowChart('Ask', nothing, 'ask', { description: 'Sends it' })
    .addPausableFunction('Wait for a yes', { execute: () => ({}), resume: nothing }, 'wait', 'Only a person may say it')
    .addDeciderFunction('Good enough?', () => 'yes', 'good', 'Looks at the answer')
    .addFunctionBranch('yes', 'Keep it', nothing, 'It is good')
    .addPausableFunctionBranch('no', 'Try again', { execute: () => ({}), resume: nothing }, 'It is not', { loopTo: 'ask' })
    .end()
    .build();
  const text = drawn('Until it is good', chart);
  expect(text).toContain('step_no --> step_ask');
  expect(text).toContain('- **Wait for a yes**: Only a person may say it. The run pauses here until somebody lets it go on.');
  expect(text).toContain('- **Try again**: It is not. The run pauses here until somebody lets it go on.');
  expect(text).toContain('- **Keep it**: It is good.\n');
  expect(text).toMatch(/\n\nSteps that go back:\n\n- \*\*Try again\*\* goes back to \*\*Ask\*\*$/);
});

it('goes from left to right when a step has many ways out, because they would be too small beside each other', () => {
  const ways = (count: number) => Array.from({ length: count }, (_, at) => at).reduce((list, at) => list.addFunctionBranch(`way${String(at)}`, 'A way', nothing, 'Goes'), flowChart('First', nothing, 'first').addDeciderFunction('Which?', () => 'way0', 'which')).end().build();
  expect(drawn('Two', ways(2))).toContain('flowchart TD');
  expect(drawn('Three', ways(3))).toContain('flowchart LR');
});
