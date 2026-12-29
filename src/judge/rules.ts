/** What one run shows about one case. */
export type Result = 'right' | 'wrong' | 'not tested' | 'contradiction';

/** Yes-or-no facts. One that could not be established is left out, and a missing fact never counts as right. */
export interface Facts {
  readonly conflicts: boolean;
  readonly hasRun: boolean;
  /** No turn before it is missing. */
  readonly knowsBefore?: boolean;
  readonly whole?: boolean;
  readonly failed?: boolean;
  /** The model's own words are known, apart from what was added to them. */
  readonly ownWords?: boolean;
  readonly answered?: boolean;
  /** The answer has words in it. */
  readonly spoke?: boolean;
  /** Nothing stopped the agent before it was done. */
  readonly finished?: boolean;
  /** The case says that nobody knows the right answer. */
  readonly isOpen?: boolean;
  readonly fits?: boolean;
  readonly usedTools?: boolean;
  /** Did the tools run with the input that the case names? Also `yes` when it names none. */
  readonly input?: 'yes' | 'other' | 'not known';
  readonly varies?: boolean;
}

/**
 * What a run shows, as a table of which the first rule that fits decides. "Right" has to be earned by a rule of its own.
 * The order matters: a wrong answer stays wrong, even when a tool did not run.
 */
export const rules = [
  { then: 'cases-conflict', when: { conflicts: { eq: true } }, label: 'other cases ask the same, and no answer could be right for all of them' },
  { then: 'no-run', when: { hasRun: { eq: false } }, label: 'no saved run asks this question' },
  { then: 'turn-missing', when: { knowsBefore: { eq: false } }, label: 'it is not known what was asked before in this conversation' },
  { then: 'cut-off', when: { whole: { eq: false } }, label: 'the recording is not the whole run' },
  { then: 'failed', when: { failed: { eq: true } }, label: 'the run ended in an error instead of an answer' },
  { then: 'not-its-own-words', when: { ownWords: { eq: false } }, label: 'the model’s own answer cannot be told from the text the person got' },
  { then: 'no-answer', when: { answered: { eq: false } }, label: 'the run ended without an answer, for example because it waits for a person' },
  { then: 'does-not-fit', when: { fits: { eq: false } }, label: 'the answer is not the expected one' },
  { then: 'said-nothing', when: { spoke: { eq: false } }, label: 'the answer is empty, so there is nothing to judge' },
  { then: 'answer-unknown', when: { isOpen: { eq: true } }, label: 'nobody has said yet what the right answer is' },
  { then: 'stopped-early', when: { finished: { eq: false } }, label: 'the words are right, but the agent was stopped before it was done' },
  { then: 'tool-not-used', when: { usedTools: { eq: false } }, label: 'the words are right, but a tool it must use did not both run and work' },
  { then: 'input-not-known', when: { input: { eq: 'not known' } }, label: 'the words are right, but footprint-eval does not know with which input a tool ran' },
  { then: 'other-input', when: { input: { eq: 'other' } }, label: 'the words are right, but a tool it must use worked only with another input' },
  { then: 'always-the-same', when: { varies: { eq: false } }, label: 'the agent gives this same answer to every question, so it shows nothing' },
  {
    then: 'earned',
    when: {
      conflicts: { eq: false }, knowsBefore: { eq: true }, whole: { eq: true }, failed: { eq: false }, ownWords: { eq: true }, answered: { eq: true },
      fits: { eq: true }, spoke: { eq: true }, finished: { eq: true }, usedTools: { eq: true }, input: { eq: 'yes' }, varies: { eq: true },
    },
    label: 'the expected answer, from a whole run, and every tool it must use ran and worked',
  },
] as const;

export type Rule = (typeof rules)[number];

/** What is said when no rule fits. It never counts as right. */
export const otherwise = { branch: 'fact-missing', label: 'no rule fits, because a fact is missing' } as const;

export type RuleName = (typeof rules)[number]['then'] | typeof otherwise.branch;

/** Which result each rule leads to. */
export const resultOf: Readonly<Record<RuleName, Result>> = {
  'earned': 'right',
  'does-not-fit': 'wrong',
  'failed': 'wrong',
  'cases-conflict': 'contradiction',
  'no-run': 'not tested',
  'turn-missing': 'not tested',
  'cut-off': 'not tested',
  'not-its-own-words': 'not tested',
  'no-answer': 'not tested',
  'said-nothing': 'not tested',
  'answer-unknown': 'not tested',
  'stopped-early': 'not tested',
  'tool-not-used': 'not tested',
  'input-not-known': 'not tested',
  'other-input': 'not tested',
  'always-the-same': 'not tested',
  'fact-missing': 'not tested',
};

/** A case with several runs gets the first of these that any of its runs has. */
export const worstFirst: readonly Result[] = ['wrong', 'contradiction', 'not tested', 'right'];
