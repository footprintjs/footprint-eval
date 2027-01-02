import type { Verdicts } from '../judge/index.js';
import type { WithMixUps } from '../mixUp/index.js';
import type { WithNumbers } from '../numbers/index.js';
import type { WithOwnNumbers } from '../ownNumbers/index.js';
import { columnLines, objections } from './columns.js';
import { leftOut } from './leftOut.js';
import { countOf, linesOf } from './lines.js';
import { mixUpLines, restsOn } from './mixUps.js';
import { numberLines } from './numbers.js';

/** An evaluation as plain text, the cases that need a person first. */
export function evaluationText({ cases, columns, counts, honesty, refused, unmatched, numbers, ownNumbers, mixUps }: Verdicts & WithNumbers & WithOwnNumbers & WithMixUps): string {
  const open = cases.flatMap(({ runs }) => runs.filter(({ because }) => because === 'answer-unknown'));
  const order = ['wrong', 'contradiction', 'not tested', 'right'];
  const lines = [...cases]
    .sort((a, b) => order.indexOf(a.result) - order.indexOf(b.result))
    .map((one) => {
      const { id, result, runs } = one;
      const same = runs.filter((run) => run.result === result);
      const warned = same.some((run) => run.honesty?.warns) ? ` [honesty: ${same.flatMap((run) => run.honesty?.reasons ?? []).filter((r, i, all) => all.indexOf(r) === i).join(', ')}]` : '';
      return `${result.padEnd(13)} ${id} (${String(same.length)} of ${String(runs.length)}): ${same[0]?.why ?? ''}${warned}${[...objections(one), ...restsOn(one, mixUps)].map((text) => ` [${text}]`).join('')}`;
    });
  return linesOf([
    `${countOf(cases.length, 'case')}: ${String(counts.right)} right, ${String(counts.wrong)} wrong, ${String(counts['not tested'])} not tested, ${String(counts.contradiction)} contradicting`,
    ...mixUpLines(mixUps),
    ...lines,
    `The honesty check warned about ${String(honesty.warnedWhenWrong)} of ${String(honesty.wrong)} wrong answers and ${String(honesty.warnedWhenRight)} of ${String(honesty.right)} right ones.`,
    ...(open.length === 0 ? [] : [`It also warned about ${String(open.filter((run) => run.honesty?.warns).length)} of ${countOf(open.length, 'run')} for which nobody has said yet what the right answer is.`]),
    ...columnLines({ columns, cases, ...(ownNumbers && { ownNumbers }) }),
    ...numberLines(numbers),
    ...leftOut({ refused, unmatched }),
  ]);
}
