/**
 * The numbers that your own strategies give back, such as how many of the right notes reached the model: what is usual in each version, and whether that changed.
 *
 * They change no verdict. A run without the number is "not known", never 0. In a comparison such a run is taken as if it had gone against the change, so a version that crashes in its bad runs does not look better by those that are left.
 *
 * A difference has to pass the same check for luck as time and tokens, and all numbers that are compared share the one time in 20.
 */
export { ownChanges, type OwnNumberChange } from './changes.js';
export { ownNumbers, type OwnNumber, type WithOwnNumbers } from './usual.js';
