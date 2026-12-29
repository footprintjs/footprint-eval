/**
 * Takes the questions out of saved runs, letter for letter, so that a real run can become a test.
 *
 * What is right only a person can say. So every question starts as `{ unknown: true }`, and you put the answer in once you know it. An answer of the agent is never taken for the right one.
 */
export { casesFrom } from './casesFrom.js';
