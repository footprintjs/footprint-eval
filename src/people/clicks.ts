/** What a person pressed so far, and what is still open. It runs in the browser, so nothing here needs Node. */
import { FORMAT, type Judged, type Returned, type Said } from './file.js';
import type { JudgeData } from './judgePage.js';

/** By the mark of the answer, then by the mark of the column's words. */
export type Clicks = Readonly<Record<string, Readonly<Record<string, Said>>>>;
type Shown = Pick<JudgeData, 'cards' | 'columns'>;

/** One press of a button. Pressing another one later replaces it. */
export const press = (now: Clicks, answer: string, words: string, said: Said): Clicks => ({ ...now, [answer]: { ...now[answer], [words]: said } });

/** Not the person's subject: that goes for everything still open about this answer. What was judged stays. */
export const passOver = (now: Clicks, answer: string, columns: JudgeData['columns']): Clicks => ({ ...now, [answer]: { ...Object.fromEntries(columns.map(({ words }) => [words, 'not my subject' as const])), ...now[answer] } });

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

/** What to call the file, such as `verdicts-ana.json`. */
export const nameFor = (holds: Returned<unknown>['holds'], person: string): string => `${holds}-${person.normalize().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'person'}.json`;
