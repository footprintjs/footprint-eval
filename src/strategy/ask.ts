import type { Cell, Look, Opinion, Strategy, Verdict } from './types.js';

const verdicts: readonly Verdict[] = ['good', 'bad', 'cannot tell'];
const isBag = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === 'object' && value !== null;
const words = (value: unknown): string | undefined => (typeof value === 'string' && value.trim() !== '' ? value : undefined);

/** A cell that says nothing about the run, and why. */
export const cannotTell = (column: string, why: string): Cell => ({ column, verdict: 'cannot tell', word: 'cannot tell', why });
const broke = (column: string, why: string): Cell => ({ ...cannotTell(column, why), failed: true });

/** Asks one strategy about one run. Whatever goes wrong in it stays in its own column, and never counts as good. */
export async function ask(strategy: Strategy, look: Look): Promise<Cell> {
  const column = strategy.name;
  let given: unknown;
  try {
    given = await strategy.judge(look);
  } catch (error) {
    return broke(column, `the strategy itself failed: ${words(isBag(error) ? error['message'] : error) ?? 'it gave no reason'}`);
  }
  const { verdict, why }: Partial<Record<keyof Opinion, unknown>> = isBag(given) ? given : {};
  const said = verdicts.find((one) => one === verdict);
  if (said === undefined) return broke(column, `the strategy gave back no verdict. It must be one of: ${verdicts.join(', ')}`);
  return { column, verdict: said, word: said, why: words(why) ?? 'the strategy gave no reason' };
}
