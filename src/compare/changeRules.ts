import type { Share } from './tally.js';

/** What happened to one case between the two versions. */
export type Change = 'broke' | 'fixed' | 'still right' | 'still wrong' | 'cannot tell';

/** The facts the rules look at. */
export interface ChangeFacts {
  /** Both versions have a result of right or wrong. */
  readonly tested: boolean;
  /** How often the new version is right, against the old one. */
  readonly share: Share;
  /** Not one run of either version is wrong. */
  readonly allRight: boolean;
}

export const changeRules = [
  { then: 'broke', when: { tested: { eq: true }, share: { eq: 'less' } }, label: 'right less often than before' },
  { then: 'fixed', when: { tested: { eq: true }, share: { eq: 'more' } }, label: 'right more often than before' },
  { then: 'still right', when: { tested: { eq: true }, share: { eq: 'same' }, allRight: { eq: true } }, label: 'right in every run of both versions' },
  { then: 'still wrong', when: { tested: { eq: true }, share: { eq: 'same' }, allRight: { eq: false } }, label: 'wrong as often as before' },
] as const;

export const cannotTell = { branch: 'cannot tell', label: 'one of the versions was not tested here' } as const;

export const changes: readonly Change[] = ['broke', 'fixed', 'still right', 'still wrong', 'cannot tell'];
