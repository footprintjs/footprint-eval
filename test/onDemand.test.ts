/** Folders are loaded when a run needs them, and not before. */
import { afterEach, expect, it, vi } from 'vitest';

import { cases, runsOf } from '../examples/siteAgent.js';
import { evaluate } from '../src/index.js';

afterEach(() => { vi.doUnmock('../src/honesty/index.js'); vi.resetModules(); });

it('the honesty check, and AgentFootprint with it, is loaded only when there is a run to look at', async () => {
  const loaded = vi.fn();
  vi.doMock('../src/honesty/index.js', () => { loaded(); return { honestyOf: () => ({ standing: 'consistent', reasons: [], warns: false }) }; });
  expect((await evaluate({ cases, runs: [] })).counts['not tested']).toBe(cases.length);
  expect(loaded).not.toHaveBeenCalled();
  await evaluate({ cases, runs: await runsOf('good') });
  expect(loaded).toHaveBeenCalledOnce();
});

it('a wrong case is refused before anything is loaded', async () => {
  const loaded = vi.fn();
  vi.doMock('../src/judge/index.js', () => { loaded(); return {}; });
  await expect(evaluate({ cases: [{ id: '' }] as never, runs: [] })).rejects.toThrow();
  expect(loaded).not.toHaveBeenCalled();
  vi.doUnmock('../src/judge/index.js');
});
