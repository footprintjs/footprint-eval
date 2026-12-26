import { describe, expect, it } from 'vitest';

import { runsOf } from '../../examples/siteAgent.js';
import { readAll } from '../recording/index.js';
import { honestyOf } from './index.js';

const first = async (version: 'good' | 'admits') => readAll((await runsOf(version)).slice(0, 1)).runs[0]!.recording;

describe('what the record says about its own answer', () => {
  it('objects to nothing when the tool looked everywhere', async () => {
    expect(honestyOf(await first('good'))).toEqual({ standing: 'consistent', reasons: [], warns: false });
  });
  it('warns when the tool says it did not look everywhere', async () => {
    expect(honestyOf(await first('admits'))).toEqual({ standing: 'not-sure', reasons: ['coverage-gap'], warns: true });
  });
  it('does not vouch for a record without content', () => {
    expect(honestyOf({ events: [] })).toEqual({ standing: 'not-assessed', reasons: [], warns: false });
  });
});
