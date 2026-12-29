import { admitColumn, whenUnsure, type JudgeColumn } from '../criteria/index.js';
import { htmlPage } from '../page/index.js';
import { cardsOf, type Card } from './cards.js';
import { InvalidPeopleError } from './error.js';
import { markOf, wordsOf } from './marks.js';

/** What the page for verdicts shows, and nothing else: no verdict of an AI or of another person, and no expected answer. */
export interface JudgeData {
  /** Stands for everything on the page, so that a browser never mixes up the clicks of two pages. */
  readonly page: string;
  readonly title: string;
  readonly cards: readonly Card[];
  readonly columns: readonly (Pick<JudgeColumn, 'name' | 'asks' | 'good' | 'bad'> & { readonly cannotTell: string; readonly words: string })[];
}

/** What a reader sees where the page cannot work, as in the preview of a mail. */
export const openIt = 'Please save this file and open it in a browser, such as Chrome. Its buttons do not work here.';

function admitted(ask: readonly JudgeColumn[]): JudgeData['columns'] {
  if (!Array.isArray(ask) || ask.length === 0) throw new InvalidPeopleError('ask must be a list with at least one column, such as [helpful]');
  const columns = Array.from(ask, (one) => admitColumn(one, InvalidPeopleError));
  const names = columns.map(({ name }) => name.trim().toLowerCase());
  const twice = columns.find((_, at) => names.indexOf(names[at]!) < at);
  if (twice !== undefined) throw new InvalidPeopleError(`two columns are called "${twice.name}"`);
  const [compares, needsTools] = [columns.find(({ seesExpected }) => seesExpected), columns.find(({ seesTools }) => seesTools)];
  if (needsTools !== undefined) throw new InvalidPeopleError(`the column "${needsTools.name}" compares with what the tools returned, and the page does not show that`);
  if (compares !== undefined) throw new InvalidPeopleError(`the column "${compares.name}" compares with what the case expects, and the page does not show that`);
  return columns.map((column) => ({ name: column.name, asks: column.asks, good: column.good, bad: column.bad, cannotTell: column.cannotTell ?? whenUnsure, words: wordsOf(column) }));
}

/**
 * A page that asks people to judge the answers of saved runs, by the words you give. Write it to a file and send it to them.
 * It holds the questions and the answers, so think about who gets it.
 */
export function askPeople({ title = 'How good are these answers?', runs, ask }: { readonly title?: string; readonly runs: readonly unknown[]; readonly ask: readonly JudgeColumn[] }): string {
  const columns = admitted(ask);
  const cards = cardsOf(runs);
  if (cards.length === 0) throw new InvalidPeopleError('there is no answer to judge. A run needs an answer, and a recording that is whole and not hidden');
  const page = markOf('verdicts', title, ...cards.map(({ marks }) => marks.answer).sort(), ...columns.map(({ words }) => words));
  const data: JudgeData = { page, title, cards, columns };
  return htmlPage({ title, program: 'people/judge', data, without: openIt });
}
