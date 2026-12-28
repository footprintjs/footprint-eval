import type { Settled } from './chart.js';

/** Which answer was judged, and by which words. The marks stand for them. */
export interface Place {
  readonly answer: string;
  readonly column: string;
  readonly words: string;
}
/** Verdicts that somebody gave, and that do not count here. */
export interface Elsewhere {
  /** How many people gave one there, and said nothing here. */
  readonly people: number;
  readonly what: string;
}

/**
 * An old verdict never counts for a new answer or for new words. It is not hidden either: this finds it, and names every person once.
 * `about` is everything that was said about answers to the same question.
 */
export function elsewhere(about: readonly Settled[], { answer, column, words }: Place): readonly Elsewhere[] {
  const own = about.filter((one) => one.column === column);
  const here = own.find((one) => one.answer === answer && one.words === words);
  const spoke = new Set([...(here?.judged ?? []), ...(here?.passed ?? [])]);
  const countNew = (places: readonly Settled[]): number => {
    const people = new Set(places.flatMap(({ judged }) => judged).filter((id) => !spoke.has(id)));
    for (const id of people) spoke.add(id);
    return people.size;
  };
  const found = [
    { people: countNew(own.filter((one) => one.answer === answer)), what: 'this answer only by other words' },
    { people: countNew(own), what: 'only another answer to the same question' },
  ];
  return found.filter(({ people }) => people > 0);
}
