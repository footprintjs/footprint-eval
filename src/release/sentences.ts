import { countOf } from '../report/index.js';
import type { Objection } from './objections.js';

const listed = (what: string) => (about: readonly string[]): string => `${countOf(about.length, 'question')} ${what}: ${about.join(', ')}`;

/** Every objection as a sentence. */
export const sentences: Readonly<Record<Objection, (about: readonly string[]) => string>> = {
  'nothing-judged': () => 'no answer was judged, so nothing speaks for it either',
  'mixed-up': (about) => about.join(' '),
  'broke': listed('broke'),
  'crashes': listed('crashed more often than before'),
  'wrong': listed('got a wrong answer, or an error instead of one'),
  'not-judged': (about) => `${countOf(about.length, 'question')} could not be judged in every run: ${about.join('; ')}`,
  'old-not-judged': listed('may have been better before, because not every old run got a verdict'),
  'not-read': (about) => `${countOf(about.length, 'file')} could not be read: ${about.join('; ')}`,
  'column-objects': (about) => about.join('; '),
  'column-silent': (about) => about.join('; '),
};
