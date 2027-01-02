import { describe, expect, it } from 'vitest';

import { readAll, readRecording, recordingsIn } from './index.js';

const turn = (id: string, question: string, answer?: string, failed = false) => ({
  format: 'agentfootprint.recording.v1', run: { runId: id, complete: true, droppedEvents: 0 },
  recording: { snapshot: { sharedState: { llmLatestContent: answer } }, events: [
    { type: 'agentfootprint.agent.turn_start', payload: { userPrompt: question, turnIndex: 0 } },
    ...(failed ? [{ type: 'agentfootprint.error.fatal' }] : []), ...(answer === undefined ? [] : [{ type: 'agentfootprint.agent.turn_end', payload: { finalContent: answer } }]),
  ] },
});
const talk = (asks: readonly unknown[], ...turns: readonly unknown[]) => ({ format: 'footprint-eval.talk.v1', asks, turns });

describe('a file that holds a whole conversation', () => {
  it('is the run of its last question, and knows what was said before', () => {
    const { runs, refused } = readAll([talk(['A', 'B', 'C'], turn('1', 'A', 'a'), turn('2', 'B', 'b'), turn('3', 'C', 'c'))]);
    expect(refused).toEqual([]);
    expect(runs).toEqual([expect.objectContaining({ id: '3', question: 'C', answer: 'c', before: [{ question: 'A', answer: 'a' }, { question: 'B', answer: 'b' }] })]);
  });
  it('is a run of its last question that failed, when the agent failed on the way', () =>
    expect(readRecording(talk(['A', 'B', 'C'], turn('1', 'A', 'a'), turn('2', 'B', undefined, true)))).toMatchObject({ id: '2', question: 'C', failed: true, before: [{ question: 'A', answer: 'a' }, { question: 'B' }] }));
  it('does not know a question that was hidden', () => expect(readRecording(talk(['A', 'B'], turn('1', '[REDACTED]', 'a'), turn('2', 'B', 'b')))).toMatchObject({ before: [undefined] }));
  it.each<[string, unknown]>([
    ['has no turn', talk(['A'])], ['has more turns than questions', talk(['A'], turn('1', 'A', 'a'), turn('2', 'B', 'b'))], ['has no questions', { ...talk([]), asks: 'A' }], ['asks a number', talk([1], turn('1', 'A', 'a'))],
    ['ends early after an answer', talk(['A', 'B'], turn('1', 'A', 'a'))], ['holds another conversation', talk(['A'], talk(['A'], turn('1', 'A', 'a')))],
  ])('is refused when it %s', (_, file) => expect(readRecording(file)).toBe('not a saved recording'));
  it('is refused for the reason of a turn that cannot be read', () => expect(readRecording(talk(['A'], { ...turn('1', 'A', 'a'), format: 'x' }))).toBe('a recording format this version does not know'));
  it('gives back its recordings one by one, and any other file as it is', () => {
    const [one, two] = [turn('1', 'A', 'a'), turn('2', 'B', 'b')];
    expect(recordingsIn(talk(['A', 'B'], one, two))).toEqual([one, two]);
    expect(recordingsIn(one)).toEqual([one]);
    expect(recordingsIn(null)).toEqual([null]);
  });
});
