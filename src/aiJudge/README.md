<!-- Made from the code by `npm run readmes`. Change the code, and not this file. -->

# aiJudge

An AI that judges answers. It has a door of its own, `footprint-eval/ai-judge`, so the rest of the library never calls a model. Anything that is not a finished verdict is an error. Then the column says "cannot tell", and never "good".

Each flowchart gets only the few things it needs, and knows nothing of files, money or providers. A step that fails ends the look, and nothing is saved. The flowcharts are loaded with the first look, and the part that asks only when something has to be asked.

Uses [`criteria`](../criteria), [`judge`](../judge), [`recording`](../recording), [`running`](../running), [`strategy`](../strategy).

## Its steps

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
- **Say that it cannot tell**: The case does not say what the answer should say, or footprint-eval does not know what the tools returned or were asked for, so there is nothing to compare with.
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

## What it offers

- **`backed`** ([../criteria/ready.ts](../criteria/ready.ts)): Is the answer made of what the tools returned?
- **`helpful`** ([../criteria/ready.ts](../criteria/ready.ts)): Ready column: does the person get what they asked for, or a plain word that it cannot be had?
- **`meaning`** ([../criteria/ready.ts](../criteria/ready.ts)): Finds right answers in words the case did not foresee.
- **`tone`** ([../criteria/ready.ts](../criteria/ready.ts)): Ready column: is the answer polite, calm and to the point?
- **`InvalidJudgeError`** ([admit.ts](admit.ts)): The judge was set up wrong, for example without a price or a limit.
- **`aiJudge`** ([aiJudge.ts](aiJudge.ts)): An AI that judges answers, for the `strategies` of `evaluate` and `compareVersions`.
- **`inOtherWords`** ([otherWords.ts](otherWords.ts)): The answers that may be right in words the case did not foresee, found with the column `meaning`.

Types: [`JudgeColumn`](../criteria/types.ts), [`OtherWords`](otherWords.ts), [`AiJudge`](types.ts), [`JudgeSettings`](types.ts), [`Price`](types.ts), [`Spent`](types.ts)

## What works inside

- **`admitSettings`** ([admit.ts](admit.ts)): Refuses a judge without a price or a limit, before anything is spent.
- **`askChart`** ([askChart.ts](askChart.ts)): Asks the model, but only when the call fits into the limit.
- **`sendChart`** ([askChart.ts](askChart.ts)): Sends the question, reads the reply, and saves the verdict.
- **`asking`** ([asking.ts](asking.ts)): Puts together what is needed to ask the model.
- **`keepFailure`** ([failure.ts](failure.ts)): Keeps the error of a step for whoever asked.
- **`fromTools`** ([fromTools.ts](fromTools.ts)): Everything that the tools returned in one run, as the agent's own model read it, and never what a rule withheld from it.
- **`lookChart`** ([lookChart.ts](lookChart.ts)): One look of the AI judge, as a flowchart.
- **`lookOnce`** ([lookOnce.ts](lookOnce.ts)): Puts one look together: runs its flowchart, tells its story, and lets go of everything it held on to, however it ends.
- **`mostItCanCost`** ([money.ts](money.ts)): The most a request can cost.
- **`costOf`** ([money.ts](money.ts)): What it did cost, or nothing when the provider gave no usable receipt.
- **`purseWith`** ([money.ts](money.ts)): Counts every call before it is sent, so that many calls at once cannot pass the limit together.
- **`oneCallOn`** ([money.ts](money.ts)): The money of one call: sets it aside, counts what it really cost, and gives back the rest.
- **`opinionIn`** ([reply.ts](reply.ts)): An opinion, if these words are one: from the judge, or from a saved file.
- **`readReply`** ([reply.ts](reply.ts)): Reads the reply strictly.
- **`parsed`** ([reply.ts](reply.ts)): What a JSON text holds, or nothing when it cannot be read.
- **`nameOf`** ([shelf.ts](shelf.ts)): One name for one question to one model.
- **`shelfIn`** ([shelf.ts](shelf.ts)): The saved verdicts, one file each, so that a person can read them.
- **`takeTurns`** ([turns.ts](turns.ts)): The same question while its first call is still out waits for that one, instead of paying twice.
- **`instructionsOf`** ([words.ts](words.ts)): What the judge is told.
- **`messageOf`** ([words.ts](words.ts)): Only this leaves the computer: the question, the answer and, for a column that asks for it, what the case expects or what the tools returned.
- **`replyForm`** ([words.ts](words.ts)): The same demand as a form, for the providers that can hold a model to one.

Types: [`AskParts`](askChart.ts), [`AskState`](askChart.ts), [`Desk`](desk.ts), [`Ticket`](desk.ts), [`OrStop`](failure.ts), [`Failure`](failure.ts), [`Returned`](fromTools.ts), [`Returnings`](fromTools.ts), [`Found`](lookChart.ts), [`LookParts`](lookChart.ts), [`Said`](lookChart.ts), [`Purse`](money.ts), [`OneCall`](money.ts), [`Asked`](shelf.ts), [`About`](shelf.ts), [`Shelf`](shelf.ts), [`Turn`](turns.ts), [`Turns`](turns.ts)
