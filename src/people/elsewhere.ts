import type { Voice } from './chart.js';

/** Verdicts that somebody gave, and that do not count here. */
export interface Elsewhere {
  /** How many people gave one there, and said nothing here. */
  readonly people: number;
  readonly what: string;
}
/** Everything that was said about this answer by any words, and about any answer to this question. */
export interface Around {
  readonly answer: readonly Voice[];
  readonly question: readonly Voice[];
}

/** An old verdict never counts for a new answer or for new words. It is not hidden either: this finds it, and names every person once. `here` is what does count. */
export function elsewhere(here: readonly Voice[], around: Around, column: string): readonly Elsewhere[] {
  const spoke = new Set(here.map(({ id }) => id));
  const countNew = (voices: readonly Voice[]): number => {
    const people = new Set(voices.filter((one) => one.column === column && one.said !== 'not my subject' && !spoke.has(one.id)).map(({ id }) => id));
    for (const id of people) spoke.add(id);
    return people.size;
  };
  const found = [
    { people: countNew(around.answer), what: 'this answer only by other words' },
    { people: countNew(around.question), what: 'only another answer to the same question' },
  ];
  return found.filter(({ people }) => people > 0);
}
