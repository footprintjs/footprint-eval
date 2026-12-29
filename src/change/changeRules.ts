import type { Share } from './tally.js';

/** What happened to one case between the two versions. */
export type Change = 'broke' | 'fixed' | 'still right' | 'still wrong' | 'cannot tell';

/** The facts the rules look at. */
export interface ChangeFacts {
  /** Both versions have a run that is right or wrong. */
  readonly tested: boolean;
  /** How often the new version is right, against the old one. */
  readonly share: Share;
  /** Every run of both versions is right, and none shows nothing. */
  readonly allRight: boolean;
  /** A run of the old version is wrong. */
  readonly wasWrong: boolean;
}

/** What happened to a case, as a table. The first rule that fits decides. */
export const changeRules = [
  { then: 'broke', when: { tested: { eq: true }, share: { eq: 'less' } }, label: 'right less often than before' },
  { then: 'fixed', when: { tested: { eq: true }, share: { eq: 'more' } }, label: 'right more often than before' },
  { then: 'still right', when: { tested: { eq: true }, share: { eq: 'same' }, allRight: { eq: true } }, label: 'right in every run of both versions' },
  { then: 'still wrong', when: { tested: { eq: true }, share: { eq: 'same' }, wasWrong: { eq: true } }, label: 'wrong as often as before' },
] as const;

/** What is said when no rule fits. */
export const cannotTell = { branch: 'cannot tell', label: 'too little was judged to tell' } as const;

/** Everything that can happen to a case, in the order in which it is counted. */
export const changes: readonly Change[] = ['broke', 'fixed', 'still right', 'still wrong', 'cannot tell'];

/** The same rules in the words of the flowchart. */
export const sentenceFor = Object.fromEntries([...changeRules.map(({ then, label }) => [then, `is ${label}`]), [cannotTell.branch, `cannot be compared: ${cannotTell.label}`]]) as Readonly<Record<Change, string>>;
