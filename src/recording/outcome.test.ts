/** Files of whole flowcharts that are damaged, hidden or from another time. Whole ones are in `test/wholeFlowcharts.test.ts`. */
import { conversationRedaction } from 'agentfootprint/security';
import { Agent } from 'agentfootprint';
import { mock } from 'agentfootprint/providers';
import { describe, expect, it } from 'vitest';

import { saved } from '../../examples/saved.js';
import { agentThat, callThat, inARow } from '../../test/support/wholeFlowcharts.js';
import { hidesQuestion, readRecording, type SavedRun } from './index.js';

interface Event { readonly type: string; readonly meta?: object; readonly payload: Readonly<Record<string, unknown>> }
interface File { readonly recording: { readonly events: readonly Event[] } }
const file = (await saved(inARow(agentThat('At 7.'), callThat('At 8.')), 'q?')) as File;
const isOutcome = ({ type }: Event): boolean => type === 'agentfootprint.runner.outcome';
const outcome = file.recording.events.find(isOutcome)!;
const withEvents = (events: readonly Event[]) => readRecording({ ...file, recording: { ...file.recording, events } });
const others = file.recording.events.filter((one) => !isOutcome(one));
/** The same file, with another end. */
const ending = (payload: object, meta: object = outcome.meta!) => withEvents([...others, { ...outcome, meta, payload: { ...outcome.payload, ...payload } }]);

it('is said once, at the end of the whole flowchart', () => {
  expect(others).toHaveLength(file.recording.events.length - 1);
  expect(ending({})).toMatchObject({ question: 'q?', answer: 'At 8.', ownWords: true });
});

describe('the answer', () => {
  it('is that of the last agent, without what AgentFootprint added below it', () => {
    expect(ending({ answer: 'At 8.\n\nNote: not checked.', ownAnswer: 'At 8.' })).toMatchObject({ answer: 'At 8.', ownWords: true });
  });
  it.each([['is hidden', { answer: '[REDACTED]' }], ['is hidden in part', { answer: 'At 8, says [REDACTED].' }], ['does not fit what went out', { ownAnswer: 'At 9.' }], ['is no text', { ownAnswer: 7 }]])('is not known when it %s, and then it is not judged', (_, payload) => {
    const run = ending(payload);
    expect(run).toMatchObject({ ownWords: false });
    expect(run).not.toHaveProperty('answer');
  });
});

describe('what is refused, with the reason', () => {
  it.each<[string, object, string]>([
    ['a newer way to write it down', { schemaVersion: 2 }, 'a recording format this version does not know'],
    ['no way at all', { schemaVersion: undefined }, 'a recording format this version does not know'],
    ['an end that nobody knows', { status: 'asleep' }, 'not a saved recording'],
    ['an end without an answer and without a reason', { answer: undefined }, 'not a saved recording'],
    ['an answer that is no text', { answer: 7 }, 'not a saved recording'],
    ['no question', { question: undefined }, 'no question is recorded'],
    ['several ends', { answer: undefined, noAnswer: 'several-ends' }, 'the flowchart ended in several places at once, so it gave no one answer'],
    ['something else than a text', { answer: undefined, noAnswer: 'not-text' }, 'what the flowchart gave back is no text, so there is no answer to judge'],
  ])('%s', (_, payload, why) => expect(ending(payload)).toBe(why));
  it('two ends, an end beside a single agent, and the end of an inner flowchart', () => {
    expect(withEvents([...file.recording.events, outcome])).toBe('more than one agent or turn answered');
    expect(withEvents([{ type: 'agentfootprint.agent.run_configured', payload: {} }, ...file.recording.events])).toBe('more than one agent or turn answered');
    expect(ending({}, { subflowPath: ['step-1'] })).toBe('not a saved recording');
  });
  it('an end that holds nothing', () => {
    for (const payload of [null, undefined, 7, []]) expect(withEvents([...others, { ...outcome, payload } as never])).toBe('a recording format this version does not know');
  });
});

it('does not fall over a damaged description, and keeps what is left of it', () => {
  const broken = ending({ chart: null, models: [null, 7, { at: 'x' }, { at: 'step-1', model: 'm' }], durationMs: 'long' }) as SavedRun;
  expect(broken.flowchart).toEqual({ models: [{ at: 'step-1', model: 'm' }], hasEnded: true });
  expect((ending({ models: undefined, chart: { id: 7, name: 'Row' } }) as SavedRun).flowchart).toEqual({ name: 'Row', milliseconds: expect.any(Number) as number, hasEnded: true });
});
it('a flowchart that hides its conversation has neither a known question nor a known answer', async () => {
  const hides = Agent.create({ provider: mock({ thinkingMs: 0, chunkDelayMs: 0, reply: 'At 8.' }), model: 'm', redact: conversationRedaction() } as never).build();
  const run = readRecording(await saved(inARow(hides as never, callThat('At 8.')), 'My number is 5551234')) as SavedRun;
  expect(run).toMatchObject({ ownWords: false, failed: false });
  expect(run).not.toHaveProperty('answer');
  expect(hidesQuestion(run)).toBe(true);
  expect(JSON.stringify(run)).not.toContain('5551234');
});
