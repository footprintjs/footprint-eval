/**
 * Does a text contain this phrase or number? Whole words and whole numbers only, so `41250` is not found in `412500`, and `S` not in `it's`.
 *
 * Both sides are brought to one spelling first: case, accents, quotes, bold, hyphens, digits of other scripts, minus signs, `41,250`, `1'250` and `110.00`. JSON anywhere in the text is laid out, also inside a text in JSON, so that `[381,412]` is two numbers. Some texts can be read in two ways: `total,41,250` may be a list or one number, and the stars in `src/*.ts,*.js` may be marks or part of the words. One of the ways is enough.
 *
 * It reads words, not meaning. "It is not at 41250" contains `41250`.
 */
export { mentions, sameWords } from './mentions.js';
