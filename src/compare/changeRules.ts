/** What happened to one case between the two versions. */
export type Change = 'broke' | 'fixed' | 'still right' | 'still wrong' | 'cannot tell';

export const changeRules = [
  { then: 'broke', when: { before: { eq: 'right' }, after: { eq: 'wrong' } }, label: 'right before, wrong now' },
  { then: 'fixed', when: { before: { eq: 'wrong' }, after: { eq: 'right' } }, label: 'wrong before, right now' },
  { then: 'still right', when: { before: { eq: 'right' }, after: { eq: 'right' } }, label: 'right in both versions' },
  { then: 'still wrong', when: { before: { eq: 'wrong' }, after: { eq: 'wrong' } }, label: 'wrong in both versions' },
] as const;

export const cannotTell = { branch: 'cannot tell', label: 'one of the versions was not tested here' } as const;

export const changes: readonly Change[] = ['broke', 'fixed', 'still right', 'still wrong', 'cannot tell'];
