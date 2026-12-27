import type { LLMRequest, LLMResponse } from 'agentfootprint/providers';

import type { Price } from './types.js';

const MILLION = 1_000_000;
/** Room for the words a provider adds itself, for example to hold a model to a form. */
const ADDED_BY_PROVIDER = 1_000;

/** The most a request can cost. A token is at least one byte long, so there are never more tokens than bytes. */
export function mostItCanCost({ systemPrompt = '', messages, outputFormat }: LLMRequest, maxTokens: number, price: Price): number {
  const bytes = Buffer.byteLength(systemPrompt + JSON.stringify(messages) + JSON.stringify(outputFormat ?? ''));
  return ((bytes + ADDED_BY_PROVIDER) * price.input + maxTokens * price.output) / MILLION;
}

/** What it did cost, or nothing when the provider gave no usable receipt. */
export function costOf({ usage }: Pick<LLMResponse, 'usage'>, price: Price): number | undefined {
  const { input, output, cacheRead = 0, cacheWrite = 0, thinking = 0, inputBasis, final } = usage;
  // The judge asks for no cache. If a provider keeps one anyway and counts it apart, it counts as plain input.
  const read = inputBasis === 'total' ? input : input + cacheRead + cacheWrite;
  // Some providers report thinking apart, and it is billed. Where nothing is promised, it may count twice rather than not at all.
  const written = final === true ? output : output + thinking;
  const dollars = (read * price.input + written * price.output) / MILLION;
  const sane = [input, output, cacheRead, cacheWrite, thinking].every((count) => count >= 0) && read > 0 && output > 0;
  return sane && Number.isFinite(dollars) ? dollars : undefined;
}

export interface Purse {
  /**
   * Sets the most a call can cost aside, and gives back how to close it with the real cost. Without a cost, the most stays counted.
   * When only calls that are still out stand in the way, it waits for them. It gives back nothing when the limit could be passed.
   */
  readonly take: (most: number) => Promise<((real?: number) => void) | undefined>;
  readonly spent: () => number;
}

/** Counts every call before it is sent, so that many calls at once cannot pass the limit together. */
export function purseWith(limit: number): Purse {
  let [counted, out] = [0, 0];
  const waiting: (() => void)[] = [];
  return {
    take: async (most) => {
      while (counted + most > limit) {
        if (out === 0) return undefined;
        await new Promise<void>((goOn) => waiting.push(goOn));
      }
      counted += most;
      out++;
      return (real = most) => {
        counted += real - most;
        out--;
        for (const goOn of waiting.splice(0)) goOn();
      };
    },
    spent: () => counted,
  };
}

/** The money of one call. */
export interface OneCall {
  /** False when the limit could be passed. Then nothing is set aside. */
  readonly setAside: (most: number) => Promise<boolean>;
  /** Gives back what it did not cost. Only the first time counts, so it can always be called at the end. */
  readonly close: (real?: number) => void;
}

/** The money of one call: sets it aside, counts what it really cost, and gives back the rest. When nobody knows what it cost, all of it stays counted. */
export function oneCallOn({ take }: Pick<Purse, 'take'>): OneCall {
  let giveBack: ((real?: number) => void) | undefined;
  return {
    setAside: async (most) => {
      giveBack = await take(most);
      return giveBack !== undefined;
    },
    close: (real) => {
      giveBack?.(real);
      giveBack = undefined;
    },
  };
}
