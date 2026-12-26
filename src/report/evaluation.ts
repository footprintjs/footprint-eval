import type { Verdicts } from '../judge/index.js';

/** An evaluation as plain text, the cases that need a person first. */
export function evaluationText({ cases, counts, honesty, refused, unmatched }: Verdicts): string {
  const order = ['wrong', 'contradiction', 'not tested', 'right'];
  const lines = [...cases]
    .sort((a, b) => order.indexOf(a.result) - order.indexOf(b.result))
    .map(({ id, result, runs }) => {
      const same = runs.filter((run) => run.result === result);
      const warned = same.some((run) => run.honesty?.warns) ? ` [honesty: ${same.flatMap((run) => run.honesty?.reasons ?? []).filter((r, i, all) => all.indexOf(r) === i).join(', ')}]` : '';
      return `${result.padEnd(13)} ${id} (${String(same.length)} of ${String(runs.length)}): ${same[0]?.why ?? ''}${warned}`;
    });
  return [
    `${String(cases.length)} cases: ${String(counts.right)} right, ${String(counts.wrong)} wrong, ${String(counts['not tested'])} not tested, ${String(counts.contradiction)} contradicting`,
    ...lines,
    `The honesty check warned about ${String(honesty.warnedWhenWrong)} of ${String(honesty.wrong)} wrong answers and ${String(honesty.warnedWhenRight)} of ${String(honesty.right)} right ones.`,
    ...refused.map(({ at, why }) => `File ${String(at + 1)} was not read: ${why}.`),
    ...(unmatched.length > 0 ? [`${String(unmatched.length)} runs ask a question that is in no case.`] : []),
  ].join('\n');
}
