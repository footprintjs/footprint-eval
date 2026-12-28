import { htmlPage } from '../page/index.js';
import { openIt } from './judgePage.js';
import { markOf } from './marks.js';

/** What the page for questions shows. */
export interface QuestionData {
  /** Pages with another title keep their questions apart. */
  readonly page: string;
  readonly title: string;
}

/** A page that asks people for questions out of their own work, and for the right answers. Write it to a file and send it to them. In one browser, two pages with the same title share one list. */
export function askForQuestions({ title = 'Which questions should it answer?' }: { readonly title?: string } = {}): string {
  const data: QuestionData = { page: markOf('questions', title), title };
  return htmlPage({ title, program: 'people/questions', data, without: openIt });
}
