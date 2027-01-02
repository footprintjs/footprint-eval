/**
 * Could this difference be luck? An agent that is right 9 times in 10 also gives 5 right answers today and 4 tomorrow, without any change.
 *
 * It takes the right and wrong runs of two versions and asks how often luck alone would share them out this unevenly (Fisher's exact test). Up to once in 20 times counts as more than luck. With three runs or fewer on both sides it never does. When several things are looked at, they share that one time in 20.
 *
 * For numbers such as seconds it asks something else: how many runs of the new version lie in the higher half of their own question? A question is only compared with itself, so a slow question does not look like a slow version.
 */
export { chanceOfShift, clearShift, wayOf, type Numbered } from './halves.js';
export { chanceOf, mayBeChance, runsNeeded, type Count } from './mayBeChance.js';
