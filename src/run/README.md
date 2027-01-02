<!-- Made from the code by `npm run readmes`. Change the code, and not this file. -->

# run

Asks every version every question, as often as you say, and saves each run as a file. It has a door of its own, `footprint-eval/run`, because it runs your agents, and they can spend money.

It judges nothing. What comes out are recordings like all others, for `evaluate` and `compareVersions`. Every run gets a new agent and a conversation of its own, and the versions take turns.

It says before the start how many runs there will be, and refuses more than you allowed. Runs that are in the folder already are kept only when you say so, and never mixed with others: not when a question changed, and not when a version is built otherwise now. What a tool does inside no file says, so a change there it cannot notice. A folder is for one program at a time: a second one is refused, because both would pay for the same runs.

Uses [`chance`](../chance), [`expectation`](../expectation), [`mixUp`](../mixUp), [`numbers`](../numbers), [`oneTurn`](../oneTurn), [`recording`](../recording), [`report`](../report), [`running`](../running).

## Its steps

### All questions to all versions

```mermaid
flowchart LR
step_look["Look into the folder"]
step_look --> step_may_start
step_may_start["May it start?"]
step_may_start --> step_begin
step_begin["Say how many runs there will be"]
step_may_start --> step_refuse
step_refuse["Say why not"]
step_may_start --> step_each
step_each["Make every run that is missing"]
step_each --> step_end
step_end["Say what came of it"]
```

What every step does:

- **Look into the folder**: Which runs are there already, and were they asked the same questions?.
- **May it start?**: Not with more runs than you allowed, and not when new runs would be mixed with others.
- **Say how many runs there will be**: And whether they are enough to tell a difference from luck.
- **Say why not**: Nothing was asked and nothing was spent.
- **Make every run that is missing**: The versions take turns for every question.
- **Say what came of it**: A run that failed is saved like any other.

### One run

```mermaid
flowchart TD
step_make["Ask a new agent, and save the run"]
```

What every step does:

- **Ask a new agent, and save the run**: One after the other, so that no run slows another one down.

## What it offers

- **`InvalidRunError`** ([error.ts](error.ts)): The runs cannot be made, or cannot go on.
- **`runCases`** ([runCases.ts](runCases.ts)): Asks every version every question, as often as you say, with a new agent for every run, and saves each run as a file.

Types: [`AgentToAsk`](types.ts), [`RunResult`](types.ts), [`RunSettings`](types.ts)

## What works inside

- **`isAbout`** ([about.ts](about.ts)): Was this run asked what is wanted, and the same before it?
- **`admitSettings`** ([admit.ts](admit.ts)): Refuses settings that could not work, before anything is built or spent.
- **`askAgent`** ([ask.ts](ask.ts)): Asks an agent the last of these questions, after the others in the same conversation.
- **`oneRun`** ([chart.ts](chart.ts)): One run.
- **`runsChart`** ([chart.ts](chart.ts)): All questions to all versions, as a flowchart.
- **`codeOf`** ([disk.ts](disk.ts)): The short name that Node gives to what went wrong, such as `ENOENT`.
- **`isThere`** ([disk.ts](disk.ts)): Is there anything under this name?
- **`namesIn`** ([disk.ts](disk.ts)): What stands in a folder, without hidden names, such as those that a computer puts there itself.
- **`readJson`** ([disk.ts](disk.ts)): Reads a file that this library wrote.
- **`unfinishedName`** ([disk.ts](disk.ts)): The name of a file while it is written: hidden, so nobody takes it for a run, and another one each time, so two programs never write into one.
- **`writeJson`** ([disk.ts](disk.ts)): Writes a file whole or not at all: a program that is stopped in the middle leaves no half file under its name, and only a hidden one beside it.
- **`MARK`** ([lock.ts](lock.ts)): The mark of whoever makes runs in a folder.
- **`holdFolder`** ([lock.ts](lock.ts)): Keeps a folder for this call alone, until what it gives back is called.
- **`countRuns`** ([look.ts](look.ts)): How many runs a folder holds, without those that were set aside.
- **`lookInto`** ([look.ts](look.ts)): Reads what a folder holds.
- **`makerFor`** ([make.ts](make.ts)): Makes one run after the other, and saves each before the next begins.
- **`fileName`** ([names.ts](names.ts)): A name as a part of a path.
- **`pathOf`** ([names.ts](names.ts)): Where a run is saved: `runs/old/sent.1.json`.
- **`ASIDE`** ([names.ts](names.ts)): The folder of a version for runs that must not be mixed with the others.
- **`asidePathOf`** ([names.ts](names.ts)): Where such a run goes: `runs/old/set-aside/sent.1.1798876983925.json`.
- **`nthOf`** ([names.ts](names.ts)): How many runs of a question a folder can hold is not known before, so they are found by their names.
- **`isNamedAsRun`** ([names.ts](names.ts)): Is this file named as `pathOf` names a run, whatever it was asked?
- **`inTurns`** ([order.ts](order.ts)): Every run that is wanted, in the order in which they are made.
- **`jobFor`** ([parts.ts](parts.ts)): Puts the steps together for these settings and this folder.
- **`PLAN`** ([plan.ts](plan.ts)): The file in which a folder keeps what was asked.
- **`readPlan`** ([plan.ts](plan.ts)): Reads the plan of a folder.
- **`writePlan`** ([plan.ts](plan.ts)): Writes down what is asked now, and keeps the questions from before whose runs are still there.
- **`whatChanged`** ([plan.ts](plan.ts)): Which questions changed since these runs were made, and stand under the same id.
- **`purseFor`** ([purse.ts](purse.ts)): Keeps the sum of everything that was spent, also for the questions that come first in a conversation.
- **`whatItSays`** ([words.ts](words.ts)): What was thrown, in a few words.
- **`nameOf`** ([words.ts](words.ts)): `old, "sent", run 3`
- **`whenMade`** ([words.ts](words.ts)): When these runs were made, by their own clock: `on 2 Jan 2027, 14:05`, or from when to when.
- **`aboutThem`** ([words.ts](words.ts)): When they were made, and how many of them failed: `, made on 2 Jan 2027, 14:05, of which 3 failed`.
- **`planSentence`** ([words.ts](words.ts)): What will be done, before anything is.
- **`luckSentence`** ([words.ts](words.ts)): Said when so few runs cannot tell any difference from luck.
- **`costSentence`** ([words.ts](words.ts)): What everything in the folder cost together, whatever it was asked, and of how many runs nobody knows it.
- **`endSentence`** ([words.ts](words.ts)): What came of it.

Types: [`Answered`](ask.ts), [`RunParts`](chart.ts), [`Names`](disk.ts), [`Beside`](look.ts), [`Found`](look.ts), [`Made`](make.ts), [`Built`](make.ts), [`Job`](parts.ts), [`Plan`](plan.ts), [`Purse`](purse.ts), [`Sum`](purse.ts), [`Wanted`](types.ts), [`Kept`](types.ts)
