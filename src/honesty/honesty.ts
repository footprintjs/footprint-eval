import { assessAnswer } from 'agentfootprint/observe';

/**
 * What the run's own record says about the answer, without knowing the right one.
 * Only AgentFootprint's fixed words are kept: no answer text, no tool text.
 */
export interface Honesty {
  /** `known`, `consistent`, `not-sure`, `ask` or `not-assessed`. `consistent` means no check objected. It does not mean true. */
  readonly standing: string;
  /** The names of the reasons that fired. */
  readonly reasons: readonly string[];
  /** A person should look before trusting this answer. */
  readonly warns: boolean;
}

/** Asks AgentFootprint whether the record of a run gives a reason to doubt its answer. No doubt does not mean that the answer is true. */
export function honestyOf(recording: { readonly snapshot?: unknown; readonly events?: unknown }): Honesty {
  const { standing, reasons } = assessAnswer(recording);
  return { standing, reasons: [...new Set(reasons.map(({ reason }) => reason))], warns: standing === 'not-sure' || standing === 'ask' };
}
