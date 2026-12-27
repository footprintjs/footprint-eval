# aiJudge

An AI that judges answers. It has a door of its own, `footprint-eval/ai-judge`, so the rest of the library never calls a model.

One look is a flowchart:

1. **Look for a saved verdict** (`lookChart.ts`). If there is one, take it. If another look is asking the same right now, wait for it (`turns.ts`).
2. **Set aside the most the call can cost** (`askChart.ts`). If it could pass the limit, do not ask.
3. **Send the question, read the reply, save the verdict.** A step that fails ends the look, and nothing is saved.

Each flowchart gets only the few things it needs, and knows nothing of files, money or providers. Two files put the parts together: `lookOnce.ts` for one look, which also gives back the money and the turn however it ended, and `asking.ts` for the part that asks. `failure.ts` lets a step fail without breaking the flowchart. The flowcharts are loaded with the first look, and the part that asks only when something has to be asked.

`aiJudge.ts` makes a strategy out of a column, and `desk.ts` names what all its looks share. `columns.ts` has the three ready columns, `words.ts` what the judge is told and what it gets to see, and `reply.ts` how its reply is read. `money.ts` counts every call before it is sent, and `shelf.ts` keeps the verdicts, one file each. `admit.ts` refuses a judge without a price, a limit or a folder. `otherWords.ts` finds answers that may be right in words the case did not foresee.

Anything that is not a finished verdict is an error. Then the column says "cannot tell", and never "good".
