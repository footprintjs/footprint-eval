import { expect, it } from 'vitest';

import { evaluate } from '../index.js';
import { runsOf } from '../../examples/siteAgent.js';
import { answersIn, columnIn, crashesIn, isSettled, toldIn } from './sides.js';

it('counts nothing for a question that was never asked', async () => {
  const { cases } = await evaluate({ cases: [{ id: 'a', question: 'a?', expect: { says: ['b'] } }], runs: [] });
  for (const sideOf of [answersIn, crashesIn, columnIn('honesty'), toldIn('honesty')]) expect(sideOf(cases[0]!)).toEqual({ right: 0, wrong: 0, unjudged: 0 });
});

it('takes an open answer for none when the agent was stopped before it was done, whatever a column said about it', async () => {
  const [run] = (await runsOf('good')) as { recording: { events: { type: string; payload: Record<string, unknown> }[] } }[];
  const { payload: asked } = run!.recording.events.find(({ type }) => type === 'agentfootprint.agent.turn_start')!;
  const cases = [{ id: 'a', question: String(asked['userPrompt']), expect: { unknown: true } }] as const;
  const { cases: [whole] } = await evaluate({ cases, runs: [run] });
  for (const { type, payload } of run!.recording.events) if (type === 'agentfootprint.agent.turn_end') payload['stoppedEarly'] = { why: 'limit' };
  const { cases: [stopped] } = await evaluate({ cases, runs: [run] });
  expect([whole!, stopped!].map((one) => [isSettled(one.runs[0]!), one.runs[0]!.stoppedEarly, crashesIn(one), toldIn('honesty')(one)])).toEqual([
    [true, undefined, { right: 1, wrong: 0, unjudged: 0 }, { right: 1, wrong: 0, unjudged: 0 }],
    [false, true, { right: 0, wrong: 0, unjudged: 1 }, { right: 1, wrong: 0, unjudged: 0 }],
  ]);
});
