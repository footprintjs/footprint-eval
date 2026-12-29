import { admitPayer } from '../money/index.js';
import type { JudgeSettings } from './types.js';

/** The judge was set up wrong, for example without a price or a limit. The message says what is missing. */
export class InvalidJudgeError extends Error {
  override readonly name = 'InvalidJudgeError';
}

const settingKeys: readonly string[] = ['provider', 'model', 'price', 'limit', 'savedIn', 'maxTokens'];

/** Refuses a judge without a price or a limit, before anything is spent. It gives back a copy, so the limit cannot change later. */
export function admitSettings(given: JudgeSettings): Required<JudgeSettings> {
  if (typeof given !== 'object' || given === null) throw new InvalidJudgeError('an AI judge needs its settings');
  const unknown = Object.keys(given).filter((key) => !settingKeys.includes(key));
  if (unknown.length > 0) throw new InvalidJudgeError(`the judge has "${unknown.join('", "')}", which means nothing here. It can have: ${settingKeys.join(', ')}`);
  const paid = admitPayer(given, { name: 'this judge', does: 'judges' }, InvalidJudgeError);
  const savedIn: unknown = given.savedIn;
  if (typeof savedIn !== 'string' || savedIn.trim() === '') throw new InvalidJudgeError('savedIn is the folder that keeps the verdicts, so that none is paid for twice');
  return { ...paid, savedIn };
}
