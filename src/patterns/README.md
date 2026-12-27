# patterns

Which ways does an agent take, and which runs went another way than usual? It needs saved runs and nothing else: no known answers, no AI and no key. It has a door of its own, `footprint-eval/patterns`, and is loaded only when it is asked.

It counts and does not judge. A usual way can be wrong, and an unusual one right. Two runs with the same question must exist before one of them can be unusual, and an agent that calls many tools goes nearly every run another way.

Only names of tools and ids of runs come out. What was asked, answered or found stays out, also of the flowchart's own record.

<!-- Made from the code by `npm run readmes`. Do not edit. -->

## Its flowcharts

### Find patterns

```mermaid
flowchart TD
step_set_aside["Set aside runs that were cut off"]
step_set_aside --> step_list_tools
step_list_tools["List the tools of every run"]
step_list_tools --> step_count_tools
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

- **Set aside runs that were cut off**: A tool could be missing from such a recording.
- **List the tools of every run**: In order. That is the way of the run. Tools the model asked for together are one step.
- **Count how each tool was used**: In how many runs, how often it failed, and how many runs called it more than once.
- **Group runs that went the same way**: The most frequent way comes first.
- **Was a question asked more than once?**: Only then can a run be held against others with the same question.
- **Find runs that left the usual way**: Usual is what more than half of the runs with the same question did.
- **Call nothing unusual**: There is nothing to hold a run against.

<!-- Until here. -->
