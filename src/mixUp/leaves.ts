import { keyIn } from '../difference/index.js';

/** Nothing in a description of a set-up lies deeper. A damaged file can be nested as deep as it likes, and must not take the others down with it. */
const deepest = 20;

/** Every single value in some data with its path, for example `memories[0].retrieval`, written as JSON. */
export function leavesOf(data: unknown, at = '', depth = 0): readonly (readonly [string, string])[] {
  if (data === undefined || depth > deepest) return [];
  if (typeof data !== 'object' || data === null) return [[at, JSON.stringify(data)]];
  return Object.entries(data).flatMap(([key, value]) => leavesOf(value, Array.isArray(data) ? `${at}[${key}]` : keyIn(at, key), depth + 1));
}
