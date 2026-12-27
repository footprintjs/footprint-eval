# judge

One evaluation: every saved run against the cases, with fixed rules.

The honesty check is the only part that needs AgentFootprint, so it is loaded in the first step, when there is a run to look at (`facts.ts`). `rules.ts` is the judge, as a table, and the second drawing shows all of it. Every rule needs a test in `judge.test.ts` that notices when it is gone.

Correctness and honesty are the first two columns, and every strategy you bring adds one (`columns.ts`). They only stand beside the result. No column can change it.

<!-- Made from the code by `npm run readmes`. Do not edit. -->

## Its flowcharts

### One evaluation

```mermaid
flowchart TD
step_match["Match every run to its case"]
step_match --> step_each
step_each["Judge every run"]
step_each --> step_looks
step_looks["Let every strategy look"]
step_looks --> step_sum_up
step_sum_up["Sum up"]
```

What every step does:

- **Match every run to its case**: By the question. The facts about every run are collected here too.
- **Judge every run**: Each one on its own, with the same fixed rules.
- **Let every strategy look**: Every one you brought, at every run that has an answer.
- **Sum up**: One result for every case, and one column for every strategy. There is no total, because it would hide which column is bad.

### Judge one run

```mermaid
flowchart LR
step_facts["Read the facts"]
step_facts --> step_judge
step_judge["What does this run show?"]
step_judge --> step_cases_conflict
step_cases_conflict["contradiction (cases-conflict)"]
step_judge --> step_no_run
step_no_run["not tested (no-run)"]
step_judge --> step_cut_off
step_cut_off["not tested (cut-off)"]
step_judge --> step_failed
step_failed["wrong (failed)"]
step_judge --> step_not_its_own_words
step_not_its_own_words["not tested (not-its-own-words)"]
step_judge --> step_no_answer
step_no_answer["not tested (no-answer)"]
step_judge --> step_does_not_fit
step_does_not_fit["wrong (does-not-fit)"]
step_judge --> step_said_nothing
step_said_nothing["not tested (said-nothing)"]
step_judge --> step_stopped_early
step_stopped_early["not tested (stopped-early)"]
step_judge --> step_tool_not_used
step_tool_not_used["not tested (tool-not-used)"]
step_judge --> step_always_the_same
step_always_the_same["not tested (always-the-same)"]
step_judge --> step_earned
step_earned["right (earned)"]
step_judge --> step_fact_missing
step_fact_missing["not tested (fact-missing)"]
```

What every step does:

- **Read the facts**: Check whether the run ended, its tools worked and the expected answer is there.
- **What does this run show?**: Take the first rule that fits. Right is a rule of its own, so a missing fact never counts as right.
- **contradiction (cases-conflict)**: The result is contradiction: other cases ask the same, and no answer could be right for all of them.
- **not tested (no-run)**: The result is not tested: no saved run asks this question.
- **not tested (cut-off)**: The result is not tested: the recording is not the whole run.
- **wrong (failed)**: The result is wrong: the run ended in an error instead of an answer.
- **not tested (not-its-own-words)**: The result is not tested: the model’s own answer cannot be told from the text the person got.
- **not tested (no-answer)**: The result is not tested: the run ended without an answer, for example because it waits for a person.
- **wrong (does-not-fit)**: The result is wrong: the answer is not the expected one.
- **not tested (said-nothing)**: The result is not tested: the answer is empty, so there is nothing to judge.
- **not tested (stopped-early)**: The result is not tested: the words are right, but the agent was stopped before it was done.
- **not tested (tool-not-used)**: The result is not tested: the words are right, but a tool it must use did not both run and work.
- **not tested (always-the-same)**: The result is not tested: the agent gives this same answer to every question, so it shows nothing.
- **right (earned)**: The result is right: the expected answer, from a whole run, and every tool it must use ran and worked.
- **not tested (fact-missing)**: The result is not tested: no rule fits, because a fact is missing.

### One strategy looks at one run

```mermaid
flowchart TD
step_ask["Ask the strategy"]
```

What every step does:

- **Ask the strategy**: Ask the strategy about one run. If it breaks down, it spoils only its own column.

<!-- Until here. -->
