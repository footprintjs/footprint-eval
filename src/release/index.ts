/**
 * May this version go out? Yes or no, with every reason against it.
 *
 * It only reads what an evaluation or a comparison has found, and judges nothing itself. Every rule that fits speaks, not only the first one. A yes has to be earned: when nothing was judged, or a part of this version could not be judged, the answer is no.
 */
export { mayRelease, type Release } from './mayRelease.js';
export type { Asked, Findings } from './findings.js';
