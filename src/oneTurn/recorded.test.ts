import { Agent } from 'agentfootprint';
import { mock } from 'agentfootprint/providers';
import { expect, it } from 'vitest';

import { readRecording } from '../recording/index.js';
import { recorded } from './recorded.js';

const agent = (respond: () => unknown) => Agent.create({ provider: mock({ thinkingMs: 0, chunkDelayMs: 0, respond } as never), model: 'm' }).build();

it('gives back the answer and the recording of one turn', async () => {
  const one = agent(() => 'Yes.');
  const turn = await recorded(one, () => one.run({ message: 'Really?' }));
  expect(turn).toMatchObject({ answer: 'Yes.' });
  expect(readRecording(turn.file)).toMatchObject({ question: 'Really?', answer: 'Yes.', whole: true });
});
it('saves a turn that failed too, and keeps what the agent threw', async () => {
  const one = agent(() => { throw new Error('no power'); });
  const turn = await recorded(one, () => one.run({ message: 'Really?' }));
  expect(turn).toMatchObject({ whyNot: 'the agent failed', error: new Error('no power') });
  expect(readRecording(turn.file)).toMatchObject({ question: 'Really?', failed: true });
});
it('says so when nothing could be saved', async () => expect(await recorded(agent(() => 'x'), () => Promise.reject(new Error('no')))).toEqual({ whyNot: 'the agent failed, and this turn could not be saved', error: new Error('no') }));
