import { isBag } from './opened.js';

const longest = 80;

/** Leaves out what would not be shown anyway, so that a huge or very deep value costs nothing. */
function pruned(value: unknown, depth = 0): unknown {
  if (!isBag(value)) return value;
  if (depth === longest / 2) return '…';
  const some = Object.keys(value).slice(0, longest / 2).map((key) => [key, pruned(value[key], depth + 1)] as const);
  return Array.isArray(value) ? some.map(([, one]) => one) : Object.fromEntries(some);
}

/** A value in at most 80 characters. */
export function short(value: unknown): string {
  const text = JSON.stringify(pruned(value)) ?? 'nothing';
  return text.length > longest ? `${text.slice(0, longest - 1)}…` : text;
}
