import type { Verdicts } from '../judge/index.js';

/** Every file and run that was not judged. `whose` tells two versions apart. */
export function leftOut({ refused, unmatched }: Pick<Verdicts, 'refused' | 'unmatched'>, whose = ''): readonly string[] {
  const of = whose === '' ? '' : ` of the ${whose} version`;
  return [
    ...refused.map(({ at, why }) => `File ${String(at + 1)}${of} was not read: ${why}.`),
    ...(unmatched.length > 0 ? [`${String(unmatched.length)} ${unmatched.length === 1 ? 'run' : 'runs'}${of} asked a question that is in no case.`] : []),
  ];
}
