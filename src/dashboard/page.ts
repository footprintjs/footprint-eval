import { htmlPage } from '../page/index.js';
import { dataOf, type Version } from './data.js';

/**
 * Your evaluations as one HTML page. Write it to a file and open it: it needs no server, no network and nothing installed.
 * It holds the questions, the answers and every reason, so treat it like the recordings.
 */
export function dashboardPage(input: { readonly title?: string; readonly versions: readonly Version[] }): string {
  const data = dataOf(input);
  return htmlPage({ title: data.title, program: 'dashboard/app', data });
}
