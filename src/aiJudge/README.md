# aiJudge

An AI that judges answers. It has a door of its own, `footprint-eval/ai-judge`, so the rest of the library never calls a model. Anything that is not a finished verdict is an error. Then the column says "cannot tell", and never "good".

Each flowchart gets only the few things it needs, and knows nothing of files, money or providers. Two files put the parts together: `lookOnce.ts` for one look, which also gives back the money and the turn however it ended, and `asking.ts` for the part that asks. `failure.ts` lets a step fail without breaking the flowchart: the look ends there, and nothing is saved. The flowcharts are loaded with the first look, and the part that asks only when something has to be asked.

`aiJudge.ts` makes a strategy out of a column, and `desk.ts` names what all its looks share. `columns.ts` has the three ready columns, `words.ts` what the judge is told and what it gets to see, and `reply.ts` how its reply is read. `money.ts` counts every call before it is sent, `turns.ts` lets a look wait for another one that asks the same, and `shelf.ts` keeps the verdicts, one file each. `admit.ts` refuses a judge without a price, a limit or a folder. `otherWords.ts` finds answers that may be right in words the case did not foresee.

<!-- Made from the code by `npm run readmes`. Do not edit. -->

## Its flowcharts

### One look

```mermaid
flowchart LR
step_look["Look for a saved verdict"]
step_look --> step_next
step_next["What is left to do?"]
step_next --> step_nothing_to_compare
step_nothing_to_compare["Say that it cannot tell"]
step_next --> step_saved
step_saved["Take the saved verdict"]
step_next --> step_same_not_sent
step_same_not_sent["Do not ask the same again"]
step_next --> step_ask
step_ask["Ask the model"]
```

What every step does:

- **Look for a saved verdict**: See whether the same was asked before. If another look is asking it right now, wait for that one.
- **What is left to do?**: Ask the model only when nothing else settles it.
- **Say that it cannot tell**: The case does not say what the answer should say, so there is nothing to compare with.
- **Take the saved verdict**: Use what was said the last time. That costs nothing.
- **Do not ask the same again**: The same was just not sent because of the limit, so it is not sent now either.

Steps that are a flowchart of their own:

- **Ask the model**, loaded only when it is needed

### Ask the model

```mermaid
flowchart TD
step_set_aside["Set aside the most it can cost"]
step_set_aside --> step_limit
step_limit["Does it fit into the limit?"]
step_limit --> step_too_much
step_too_much["Do not ask"]
step_limit --> step_send
step_send["Send it"]
```

What every step does:

- **Set aside the most it can cost**: Reserve the most this call can cost, before anything is sent.
- **Does it fit into the limit?**: The model is asked only when the call cannot pass your limit.
- **Do not ask**: The call could pass your limit, so nothing is sent.

Steps that are a flowchart of their own:

- **Send it**

### Send it

```mermaid
flowchart TD
step_call["Send the question"]
step_call --> step_read
step_read["Read the reply"]
step_read --> step_save
step_save["Save the verdict"]
```

What every step does:

- **Send the question**: Ask the model, and count what the call cost.
- **Read the reply**: Only a finished verdict counts. Anything else is an error, and never good.
- **Save the verdict**: Keep it, so that the same question is not paid for twice.

<!-- Until here. -->
