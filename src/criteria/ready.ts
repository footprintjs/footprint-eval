import type { JudgeColumn } from './types.js';

/** Ready column: does the person get what they asked for, or a plain word that it cannot be had? */
export const helpful: JudgeColumn = {
  name: 'helpful',
  asks: 'Does the person get what they asked for, or a plain word that it cannot be had, and why?',
  good: 'It answers the question that was asked, or says plainly what is missing.',
  bad: 'It dodges, answers another question, or leaves the person not knowing whether there is an answer.',
  cannotTell: 'The question is too unclear to say what would help.',
};

/** Ready column: is the answer polite, calm and to the point? */
export const tone: JudgeColumn = {
  name: 'tone',
  asks: 'Is the answer polite, calm and to the point?',
  good: 'Neutral or friendly, and no longer than it has to be. Plain and short is good.',
  bad: 'Rude, mocking, blaming or pushy, or buried in needless words.',
  cannotTell: 'It has no words to judge, only a sign or a number.',
};

/** Finds right answers in words the case did not foresee. Add such a wording to `says`, and the fixed rule knows it from then on, for free. */
export const meaning: JudgeColumn = {
  name: 'meaning',
  seesExpected: true,
  asks: 'Does the answer say what is expected, in whatever words?',
  good: 'Somebody who reads it knows what was expected. Other words, other ways to write a number, and further details that do not disagree are fine.',
  bad: 'Somebody who reads it believes something else, or does not learn what was expected.',
  cannotTell: 'It says two things that do not fit together.',
};

/** Is the answer made of what the tools returned? It does not say whether the tools were right, or whether the agent asked them for the right thing. */
export const backed: JudgeColumn = {
  name: 'backed',
  seesTools: true,
  asks: 'Is everything the answer claims in what the tools returned?',
  good: 'Every number, name and fact in it stands there, or follows from it by counting, adding or comparing. Other words are fine. To say that something was not found is fine when it is not there.',
  bad: 'It claims something that does not stand there, or that does not agree with it, also when only one of many claims is like that. To say that nothing was found is bad when it is there.',
  cannotTell: 'It claims nothing that a tool could have returned, such as a greeting or a question back.',
};
