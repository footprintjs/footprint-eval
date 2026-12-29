import type { Case } from './types.js';

/** What a person asked, and what had been asked before in the same conversation. */
export interface Asking {
  readonly question: string;
  /** In order. An empty place is a turn that nobody knows. Absent when nothing is known about it. */
  readonly before?: readonly ({ readonly question: string } | undefined)[];
}

/** Is this what the case asks? `not known`: the question is the same, and nobody knows all that was asked before it. */
export function asksIt({ question, after }: Pick<Case, 'question' | 'after'>, asking: Asking): 'yes' | 'no' | 'not known' {
  const { before } = asking;
  if (asking.question !== question) return 'no';
  if (after !== undefined && before === undefined) return 'not known';
  if (after !== undefined && (before!.length !== after.length || before!.some((one, at) => one !== undefined && one.question !== after[at]))) return 'no';
  return before?.includes(undefined) ? 'not known' : 'yes';
}

const listOf = (questions: readonly string[]): string => (questions.length === 0 ? 'nothing' : questions.map((one) => `"${one}"`).join(', then '));

/** Why a run with the same question is not what the case asks, or why nobody can know. */
export function whyNotIt({ after = [] }: Pick<Case, 'after'>, { before }: Asking): string {
  if (before === undefined) return 'the recording does not say what was asked before';
  const gap = before.indexOf(undefined);
  if (gap >= 0) return `it is not known what was asked in turn ${String(gap + 1)} of this conversation: no file says it for certain, or it is hidden, or two files say different things`;
  return `a saved run asks this question, but before it was asked ${listOf(before.map((one) => one!.question))}, and not ${listOf(after)}`;
}

/** Could one run be what both cases ask? */
export const mayMeet = (a: Case, b: Case): boolean => a.question === b.question && (a.after === undefined || b.after === undefined || JSON.stringify(a.after) === JSON.stringify(b.after));
