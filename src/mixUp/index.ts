/**
 * Was it the version you meant? One file of the old version among those of the new one makes a comparison wrong, and nothing in its result would say so.
 *
 * Every saved run tells how its agent was built: the models, the memories, the system text, the tools with their descriptions, the step limit, the steps of its flowchart, and which AgentFootprint made the file. What most files of a version say is taken for that version. In a comparison the other version helps: files that say what it says, among files that do not, are in the wrong place. Tools, instructions and facts may be there for some questions only, so they are compared question by question, and so is a text or a model that both versions choose by the question. Everything else is compared in all files at once. What only one version chooses by the question is compared both ways, and can look like a mix-up when it is none.
 *
 * Numbers and dates in the system text, and the version of AgentFootprint, can change while nobody changes the agent. They are named, and decide nothing.
 *
 * It finds a mix-up of files, and not a wrong name. What a tool does inside is in no file, and neither is what you meant by a name that you gave.
 */
export { otherSetUp } from './another.js';
export { mixUpsBetween, mixUpsIn, type Read } from './find.js';
export type { RestsOn } from './odd.js';
export type { MixUp, SameSetUp, WithMixUps } from './types.js';
