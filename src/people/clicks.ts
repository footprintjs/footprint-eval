/** What a person pressed so far, and what is still open. It runs in the browser, so nothing here needs Node. */
import { FORMAT, type Judged, type Returned, type Said } from './file.js';
import type { JudgeData } from './judgePage.js';

/** By the mark of the answer, then by the mark of the column's words. */
export type Clicks = Readonly<Record<string, Readonly<Record<string, Said>>>>;
type Shown = Pick<JudgeData, 'cards' | 'columns'>;

/** One press of a button. Pressing another one later replaces it, and `undefined` takes it back. */
export function press(now: Clicks, answer: string, words: string, said: Said | undefined): Clicks {
  const { [words]: _, ...others } = now[answer] ?? {};
  return { ...now, [answer]: said === undefined ? others : { ...others, [words]: said } };
}

/**
 * Not the person's subject: that goes for everything still open about this answer, and what was judged stays.
 * When nothing is open any more, the press must still do something: it is taken back, or it takes the place of the verdicts.
 */
export function passOver(now: Clicks, answer: string, columns: JudgeData['columns']): Clicks {
  const sayOf = (words: string): Said | undefined => now[answer]?.[words];
  const thoseWith = (said: Said | undefined): readonly string[] => columns.map(({ words }) => words).filter((words) => sayOf(words) === said);
  const [open, passed] = [thoseWith(undefined), thoseWith('not my subject')];
  if (open.length === 0 && passed.length > 0) return passed.reduce((all, words) => press(all, answer, words, undefined), now);
  return (open.length > 0 ? open : columns.map(({ words }) => words)).reduce((all, words) => press(all, answer, words, 'not my subject'), now);
}

/** The places of the answers about which something is still open. */
export const openIn = (now: Clicks, { cards, columns }: Shown): readonly number[] => cards.flatMap(({ marks }, at) => (columns.every(({ words }) => now[marks.answer]?.[words] !== undefined) ? [] : [at]));

/** Every press on this page, as it goes into the file. Only marks, and no question or answer. */
export const itemsOf = (now: Clicks, { cards, columns }: Shown): readonly Judged[] =>
  cards.flatMap(({ marks }) => columns.flatMap(({ name, words }) => {
    const said = now[marks.answer]?.[words];
    return said === undefined ? [] : [{ ...marks, column: name, words, said }];
  }));

/** The file that a person sends back. */
export const fileOf = <Item>(about: Omit<Returned<Item>, 'format' | 'savedAt'>, now: Date): Returned<Item> => ({ format: FORMAT, ...about, savedAt: now.toISOString() });

const two = (count: number): string => String(count).padStart(2, '0');
/** What to call the file, such as `verdicts-ana-2026-12-28-14-05-09.json`. The time is in it, so that nobody sends an older file by mistake. */
export function nameFor(holds: Returned<unknown>['holds'], person: string, now: Date): string {
  const name = person.normalize().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'person';
  const time = [now.getFullYear(), ...[now.getMonth() + 1, now.getDate(), now.getHours(), now.getMinutes(), now.getSeconds()].map(two)].join('-');
  return `${holds}-${name}-${time}.json`;
}
