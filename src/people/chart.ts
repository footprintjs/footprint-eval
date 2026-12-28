import { flowChart } from 'footprintjs';

import type { Opinion } from '../strategy/index.js';
import { allSaid, type Judged, type Returned } from './file.js';
import { newestOf } from './returned.js';
import { settle, type Count } from './settle.js';

/** What people think of one answer, in one column. */
export interface Settled extends Omit<Judged, 'said'> {
  readonly count: Count;
  readonly opinion: Opinion;
  /** Who gave a verdict, and who said that it is not their subject. */
  readonly judged: readonly string[];
  readonly passed: readonly string[];
}

/** What the flowchart ends with. */
export interface Heard {
  /** Everybody whose file was read, by name. */
  people: readonly string[];
  settled: readonly Settled[];
}
interface State extends Heard {
  /** Answers about which somebody said something, counted for every column. */
  answers: number;
}

/** From the files that came back to one verdict for every answer, step by step. The files were checked before. */
export function settleChart(files: readonly Returned<Judged>[]) {
  const newest = newestOf(files);
  /** For every answer and column: what each person said last. */
  const said = new Map<string, Map<string, Judged>>();

  return flowChart<State>(
    'Take the newest file of everybody',
    (scope) => { scope.people = [...new Map(newest.map(({ by }) => [by.id, by.name.trim()])).values()].sort(); },
    'newest',
    { description: 'A page saves everything in it each time, so the same file twice counts once' },
  )
    .addFunction(
      'Put together what people said about every answer',
      (scope) => {
        for (const { by, items } of newest) {
          for (const one of items) {
            const place = JSON.stringify([one.answer, one.words]);
            if (!said.has(place)) said.set(place, new Map());
            said.get(place)!.set(by.id, one);
          }
        }
        scope.answers = said.size;
      },
      'gather',
      'Only the very same answer, judged by the very same words, belongs together',
    )
    .addFunction(
      'Settle every answer',
      (scope) => {
        scope.settled = [...said.values()].map((by) => {
          const all = [...by.values()];
          const whoIs = (passed: boolean): readonly string[] => [...by].filter(([, each]) => (each.said === 'not my subject') === passed).map(([id]) => id);
          const count = Object.fromEntries(allSaid.map((one) => [one, all.filter((each) => each.said === one).length])) as unknown as Count;
          const { said: _, ...about } = all[0]!;
          return { ...about, count, opinion: settle(count), judged: whoIs(false), passed: whoIs(true) };
        });
      },
      'settle',
      'More than half decides. Without that, nobody can tell. "Not my subject" is no verdict',
    )
    .build();
}
