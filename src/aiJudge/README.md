# aiJudge

An AI that judges answers. It has a door of its own, `footprint-eval/ai-judge`, so the rest of the library never calls a model.

`aiJudge.ts` puts the parts together and makes a strategy out of a column. `columns.ts` has the three ready columns, `words.ts` what the judge is told and what it gets to see, and `reply.ts` how its reply is read. `money.ts` counts every call before it is sent, and `shelf.ts` keeps the verdicts, one file each. `admit.ts` refuses a judge without a price, a limit or a folder. `otherWords.ts` finds answers that may be right in words the case did not foresee.

Anything that is not a finished verdict is an error. Then the column says "cannot tell", and never "good".
