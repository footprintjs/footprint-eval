<!-- Made from the code by `npm run readmes`. Change the code, and not this file. -->

# criteria

What to look for in an answer, in words: one question, and what counts as good and as bad. A person and an AI get the same words, so both judge the same thing.

Each of them becomes one column. Your own are as welcome as the ready ones here.

Uses no other folder. Used by [`aiJudge`](../aiJudge), [`people`](../people).

## What it offers

- **`admitColumn`** ([admit.ts](admit.ts)): Refuses a column that does not say what is asked, what is good and what is bad.
- **`backed`** ([ready.ts](ready.ts)): Is the answer made of what the tools returned?
- **`helpful`** ([ready.ts](ready.ts)): Ready column: does the person get what they asked for, or a plain word that it cannot be had?
- **`meaning`** ([ready.ts](ready.ts)): Finds right answers in words the case did not foresee.
- **`tone`** ([ready.ts](ready.ts)): Ready column: is the answer polite, calm and to the point?
- **`whenUnsure`** ([types.ts](types.ts)): What "cannot tell" means when a column does not say it.

Types: [`JudgeColumn`](types.ts)
