/**
 * What do your people say? One page asks them to judge answers, and one asks them for questions out of their own work. It has a door of its own, `footprint-eval/people`, and is loaded only when it is asked.
 *
 * You send a page as a file. They open it by double-click, and send a small file back. Nothing needs a server, a login or an AI. A page never shows what an AI or another person said.
 *
 * A verdict belongs to one exact answer, judged by exact words. When one of them changes, it no longer counts. Nothing that a person says changes what is right.
 */
export { helpful, tone, type JudgeColumn } from '../criteria/index.js';
export { agreement, type Agreement, type Apart, type Compared } from './agreement.js';
export { agreementLine, agreementText } from './agreementText.js';
export { InvalidPeopleError } from './error.js';
export { askPeople } from './judgePage.js';
export { peopleSaid, type People } from './peopleSaid.js';
export { askForQuestions } from './questionPage.js';
export { questionsFrom, type Proposal } from './questionsFrom.js';
