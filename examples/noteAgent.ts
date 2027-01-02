/** An agent of a shop that is given one of three notes before it answers, and two rules for choosing the note. */
import { Agent } from 'agentfootprint';
import { MEMORY_TIMING, MEMORY_TYPES, type MemoryDefinition } from 'agentfootprint/memory';
import { mock } from 'agentfootprint/providers';
import { flowChart } from 'footprintjs';

interface Note {
  readonly day: number;
  readonly text: string;
}
const notes: readonly Note[] = [
  { day: 1, text: 'refund A-1042 was sent on 24 December' },
  { day: 2, text: 'the bank is closed until 2 January' },
  { day: 3, text: 'parking opens at 8' },
];
const wordsOf = (text: string): readonly string[] => text.toLowerCase().split(/[^a-z0-9-]+/).filter((word) => word.length > 3);
const shared = (a: string, b: string): number => wordsOf(b).filter((word) => wordsOf(a).some((other) => other.startsWith(word) || word.startsWith(other))).length;

interface State {
  readonly messages: readonly { readonly content: string }[];
  scores: readonly { readonly note: Note; readonly score: number }[];
  chosen: Note;
  formatted: readonly { readonly role: 'system'; readonly content: string }[];
}
/** One flowchart, three steps. Only the score differs between the two rules. */
function rule(name: string, score: (note: Note, question: string) => number): MemoryDefinition {
  const read = flowChart<State>('Score every note', (scope) => { scope.scores = notes.map((note) => ({ note, score: score(note, scope.messages.at(-1)!.content) })); }, 'score')
    .addFunction('Choose one', (scope) => { scope.chosen = scope.scores.reduce((best, one) => (one.score > best.score ? one : best)).note; }, 'choose')
    .addFunction('Hand it over', (scope) => { scope.formatted = [{ role: 'system', content: scope.chosen.text }]; }, 'hand-over')
    .build();
  return { id: 'notes', retrieval: name, type: MEMORY_TYPES.SEMANTIC, timing: MEMORY_TIMING.TURN_START, flavor: 'rag', read } as unknown as MemoryDefinition;
}
export const newest = rule('newest', ({ day }) => day);
export const sameWords = rule('same-words', ({ text }, question) => shared(text, question));

/** A pretended model that can only read out the note it was given. The small one stops after four words. */
const provider = (words: number) => mock({ thinkingMs: 0, chunkDelayMs: 0, respond: (request) => notes.find(({ text }) => JSON.stringify(request).includes(text))?.text.split(' ').slice(0, words).join(' ') ?? 'I do not know.' });
export const buildAgent = (memory: MemoryDefinition, model: 'large' | 'small' = 'large') => Agent.create({ provider: provider(model === 'small' ? 4 : 100), model: `pretended-${model}` }).system('You answer for the shop.').memory(memory).build();
