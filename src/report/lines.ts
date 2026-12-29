/** Characters that start a new line, steer a terminal, or turn the direction of the writing. */
const unseen = /[\p{Cc}\u061c\u200e\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069]/gu;

/** Puts lines together. What a tool or a model wrote can neither add a line to a report nor change how it looks. */
export const linesOf = (lines: readonly string[]): string =>
  lines.map((line) => line.replace(unseen, (char) => `\\u{${char.codePointAt(0)!.toString(16)}}`)).join('\n');

/** `1 case`, `2 cases`. */
export const countOf = (count: number, what: string): string => `${String(count)} ${what}${count === 1 ? '' : 's'}`;

/** A question with what was asked before it, when the case says so. The same words later in a conversation are another question. */
export const inFull = (question: string, after?: readonly string[]): string =>
  after === undefined ? question : `${question} (${after.length === 0 ? 'asked first' : `after: ${after.join(' then ')}`})`;
