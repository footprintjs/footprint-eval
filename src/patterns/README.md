<!-- Made from the code by `npm run readmes`. Change the code, and not this file. -->

# patterns

Which ways do runs take, and which left the usual one? It needs saved runs and nothing else: no known answers, no AI and no key. It has a door of its own, `footprint-eval/patterns`, and is loaded only when it is asked.

It counts and does not judge. A usual way can be wrong, and an unusual one right. It takes at least three runs with the same question before one of them can be unusual. An agent that calls many tools goes nearly every run another way, and then the count of the tools tells more.

Only names of tools and ids of runs come out. What was asked, answered or found stays out, also of the flowchart's own record.

Uses [`difference`](../difference), [`recording`](../recording), [`repeats`](../repeats), [`report`](../report), [`running`](../running).

## Its steps

### Find patterns

```mermaid
flowchart TD
step_list_tools["List the tools of every run"]
step_list_tools --> step_set_aside
step_set_aside["Set aside runs that cannot be compared"]
step_set_aside --> step_count_tools
step_count_tools["Count how each tool was used"]
step_count_tools --> step_group
step_group["Group runs that went the same way"]
step_group --> step_asked_again
step_asked_again["Was a question asked more than once?"]
step_asked_again --> step_find_unusual
step_find_unusual["Find runs that left the usual way"]
step_asked_again --> step_nothing_usual
step_nothing_usual["Call nothing unusual"]
```

What every step does:

- **List the tools of every run**: In order. That is the way of the run. Tools the model asked for together are one step.
- **Set aside runs that cannot be compared**: Where a recording was cut off, a tool could be missing. Where its contents were hidden, different questions can look the same.
- **Count how each tool was used**: In how many runs, how often it failed, and how many runs called it more than once.
- **Group runs that went the same way**: The most frequent way comes first.
- **Was a question asked more than once?**: Only then can a run be held against others with the same question.
- **Find runs that left the usual way**: Usual is what more than half of the runs with the same question did.
- **Call nothing unusual**: There is nothing to hold a run against.

## What it offers

- **`findPatterns`** ([findPatterns.ts](findPatterns.ts)): Finds the ways your agent takes, the runs that left the usual one, and how each tool was used.
- **`patternsText`** ([text.ts](text.ts)): The patterns as plain text.

Types: [`Patterns`](findPatterns.ts), [`ToolUse`](toolUse.ts), [`Questions`](unusual.ts), [`Unusual`](unusual.ts), [`Way`](ways.ts)

## What works inside

- **`patternsChart`** ([chart.ts](chart.ts)): Looks for patterns, step by step.
- **`toolUse`** ([toolUse.ts](toolUse.ts)): Counts every tool.
- **`byQuestion`** ([unusual.ts](unusual.ts)): Runs that answered the same question, for every question.
- **`leftTheUsual`** ([unusual.ts](unusual.ts)): Finds the runs that left the usual way of their question.
- **`noTool`** ([ways.ts](ways.ts)): The way of a run that called no tool.
- **`wayOf`** ([ways.ts](ways.ts)): The tools of one run in order.
- **`sameWay`** ([ways.ts](ways.ts)): Groups the runs that went the same way, the most frequent way first.

Types: [`Found`](chart.ts), [`Taken`](ways.ts)
