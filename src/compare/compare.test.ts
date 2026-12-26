import { describe, expect, it } from 'vitest';

import { ask, compare, other, run, twice } from '../../test/support/versions.js';
import type { Case } from '../expectation/index.js';
import type { SavedRun } from '../recording/index.js';

describe('what happened to a case', () => {
  it.each([
    ['yes', 'no', 'broke'],
    ['no', 'yes', 'fixed'],
    ['yes', 'yes', 'still right'],
    ['no', 'no', 'still wrong'],
  ])('%s -> %s: %s', async (old, now, change) => {
    const { cases: [a], counts } = await compare([...twice('a', old), ...other], [run('a3', 'a', now), other[0]!]);
    expect(a).toMatchObject({ change });
    expect(counts).toMatchObject({ [change]: change === 'still right' ? 2 : 1 });
  });

  it('cannot be told when a version was not tested or its cases contradict each other', async () => {
    expect((await compare([...twice('a', 'yes'), ...other], other)).cases[0]).toMatchObject({ change: 'cannot tell', after: 'not tested' });
    expect((await compare([...twice('a', 'yes').map((one) => ({ ...one, stoppedEarly: true })), ...other], [run('a3', 'a', 'no'), other[0]!])).cases[0]).toMatchObject({ change: 'cannot tell', before: 'not tested', after: 'wrong' });
    const opposite: Case = { id: 'c', question: 'a', expect: { neverSays: ['yes'] } };
    expect((await compare(twice('a', 'no'), [run('a3', 'a', 'no')], [ask('a'), opposite])).cases[0]).toMatchObject({ change: 'cannot tell', before: 'contradiction' });
  });
});

describe('which recordings are compared', () => {
  it('the same ones in whatever order the files come', async () => {
    const old = [...twice('a', 'yes'), ...other];
    const now = [run('a3', 'a', 'yes', 'from a right run'), run('a4', 'a', 'no', 'from a wrong run'), run('a5', 'a', 'no', 'from another wrong run'), other[0]!];
    const expected = { change: 'broke', difference: { found: 'yes', after: '"from a wrong run"' } };
    expect((await compare(old, now)).cases[0]).toMatchObject(expected);
    expect((await compare([...old].reverse(), [...now].reverse())).cases[0]).toMatchObject(expected);
  });

  it('a whole one, even when the result of the case comes from a file cut short', async () => {
    const { cases: [a] } = await compare([...twice('a', 'yes'), ...other], [run('a3', 'a', 'yes', 2), run('a4', 'a', 'yes', 1, { whole: false }), other[0]!]);
    expect(a).toMatchObject({ change: 'cannot tell', after: 'not tested', difference: { found: 'yes', after: '2' } });
  });

  it('only whole ones: a file cut short is not a change', async () => {
    const { cases: [a] } = await compare([...twice('a', 'yes'), ...other], [run('a3', 'a', 'yes', 2, { whole: false }), other[0]!]);
    expect(a).toMatchObject({ change: 'cannot tell', difference: { found: 'unknown', why: 'the new version has no whole recording for this case' } });
    const half = [run('a1', 'a', 'yes'), run('a2', 'a', 'yes', 1, { whole: false })];
    expect((await compare([...half, ...other], [run('a3', 'a', 'no', 2), other[0]!])).cases[0]).toMatchObject({ difference: { found: 'unknown', why: expect.stringContaining('at least twice') } });
  });
});

it('looks for a shared cause among the broken cases only', async () => {
  const { sharedPlaces } = await compare([...twice('a', 'yes'), ...other], [run('a3', 'a', 'no', 2), run('b3', 'b', 'yes', 2)]);
  expect(sharedPlaces).toEqual([{ what: 'x value', seenIn: ['a'] }]);
});

it.each(['agent.turn_end', 'agent.evidence_checked'])('never calls what follows the answer a shared cause: %s', async (type) => {
  const says = (one: SavedRun): SavedRun => ({ ...one, recording: { events: [{ type: 'agentfootprint.stream.llm_end' }, { type: `agentfootprint.${type}`, payload: { value: one.answer } }] } });
  const { cases: all, sharedPlaces } = await compare([...twice('a', 'yes, a'), ...twice('b', 'yes, b')].map(says), [run('a3', 'a', 'no, a'), run('b3', 'b', 'no, b')].map(says));
  expect(all).toMatchObject([{ change: 'broke', difference: { found: 'yes', event: type } }, { change: 'broke', difference: { found: 'yes', event: type } }]);
  expect(sharedPlaces).toEqual([]);
});
