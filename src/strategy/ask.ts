import { askedWith, notCountedBy, type Tell, type ToldCell } from './telling.js';
import type { Cell, Look, Opinion, Strategy, Verdict } from './types.js';

const verdicts: readonly Verdict[] = ['good', 'bad', 'cannot tell'];
const isBag = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === 'object' && value !== null;
const words = (value: unknown): string | undefined => (typeof value === 'string' && value.trim() !== '' ? value : undefined);

/** A cell that says nothing about the run, and why. */
export const cannotTell = (column: string, why: string): Cell => ({ column, verdict: 'cannot tell', word: 'cannot tell', why });
const broke = (column: string, why: string): Cell => ({ ...cannotTell(column, why), failed: true });

/** What was thrown can be anything, also something that throws again when it is read. */
function reasonIn(error: unknown): string {
  const none = 'it gave no reason';
  try {
    return words(isBag(error) ? error['message'] : error) ?? none;
  } catch {
    return none;
  }
}

/** Asks one strategy about one run. Whatever goes wrong in it stays in its own column, and never counts as good. */
export async function ask(strategy: Strategy, look: Look): Promise<ToldCell> {
  const steps: string[] = [];
  const cell = await judged(strategy, look, (step) => steps.push(step));
  // A copy, because a strategy may go on telling after its verdict.
  return steps.length === 0 ? cell : { ...cell, steps: [...steps] };
}

async function judged(strategy: Strategy, look: Look, tell: Tell): Promise<Cell> {
  const column = strategy.name;
  try {
    // Reading the opinion can fail as well as getting it, so both happen in here.
    const given: unknown = await askedWith(strategy, look, tell);
    const opinion: Partial<Record<keyof Opinion, unknown>> = isBag(given) ? given : {};
    const { verdict, why, number } = opinion;
    const said = verdicts.find((one) => one === verdict);
    if (said === undefined) return broke(column, `the strategy gave back no verdict. It must be one of: ${verdicts.join(', ')}`);
    return { column, verdict: said, word: said, why: words(why) ?? 'the strategy gave no reason', ...(Number.isFinite(number) && { number: number as number }), ...notCountedBy(strategy, opinion) };
  } catch (error) {
    return broke(column, `the strategy itself failed: ${reasonIn(error)}`);
  }
}
