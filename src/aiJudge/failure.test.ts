import { flowChart } from 'footprintjs';
import { expect, it, vi } from 'vitest';

import { runChart } from '../running/index.js';
import { keepFailure } from './failure.js';

/** Two steps, and the first may fail. */
const twoSteps = (first: () => void | Promise<void>, { orStop } = keepFailure()) =>
  runChart<{ second?: boolean }>(flowChart<{ second?: boolean }>('First', orStop(first), 'first').addFunction('Second', (scope) => { scope.second = true; }, 'second').build());

it('a step that works changes nothing', async () => {
  const failure = keepFailure();
  expect((await twoSteps(() => undefined, failure)).state.second).toBe(true);
  expect(failure.rethrow).not.toThrow();
});
it.each([['at once', () => { throw new TypeError('broken'); }], ['later', async () => Promise.reject(new TypeError('broken'))]])('a step that fails %s stops the flowchart, prints nothing, and its own error is kept', async (_, first) => {
  const [failure, printed] = [keepFailure(), vi.spyOn(console, 'error').mockImplementation(() => undefined)];
  expect((await twoSteps(first, failure)).state.second).toBeUndefined();
  expect(printed).not.toHaveBeenCalled();
  printed.mockRestore();
  expect(failure.rethrow).toThrow(TypeError);
});
it('also when what it threw is nothing', async () => {
  const failure = keepFailure();
  await twoSteps(() => { throw undefined; }, failure);
  let caught = false;
  try { failure.rethrow(); } catch { caught = true; }
  expect(caught).toBe(true);
});
