/** Scripts that write words without a space between them, so a neighbour says nothing about where a word ends. */
const unspaced = ['Han', 'Hiragana', 'Katakana', 'Hangul', 'Thai', 'Lao', 'Khmer', 'Myanmar'].map((script) => String.raw`\p{scx=${script}}`).join('');

/** A letter, digit or accent that belongs to the word next to it. For a pattern with the flag `v`. */
export const joins = String.raw`[[\p{L}\p{N}\p{M}]--[${unspaced}]]`;
