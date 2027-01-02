/**
 * Was it the version you meant? One file of the old version among those of the new one makes a comparison wrong, and nothing in its result would say so.
 *
 * Every saved run tells how its agent was built: the models, the memories, the system text, the tools with their descriptions, the step limit, the steps of its flowchart, and which AgentFootprint made the file. What most files of a version say is taken for that version. A field on which they do not agree, such as a system text with the time of day in it, is not compared.
 *
 * It finds a mix-up of files, and not a wrong name. What a tool does inside is in no file, and neither is what you meant by a name that you gave.
 */
export { mixUpsBetween, mixUpsIn, otherSetUp, type Read } from './find.js';
export type { RestsOn } from './odd.js';
export type { MixUp, SameSetUp, WithMixUps } from './types.js';
