/**
 * Could this difference be luck? An agent that is right 9 times in 10 also gives 5 right answers today and 4 tomorrow, without any change.
 *
 * It takes the right and wrong runs of two versions and asks how often luck alone would share them out this unevenly (Fisher's exact test). Up to once in 20 times counts as more than luck. With three runs or fewer on both sides it never does. When several things are looked at, they share that one time in 20.
 *
 * When many questions got worse and hardly one got better, or several fell far, it says whether luck explains all of them together.
 */
export { chanceOf, mayBeChance, type Count } from './mayBeChance.js';
export { chanceOfSoFew, chanceOfWorse, isMostlyLess, isMostlyWorse, type OneQuestion } from './oneWay.js';
