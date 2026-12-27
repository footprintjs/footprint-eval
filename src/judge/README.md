# judge

One evaluation: every saved run against the cases, with fixed rules.

The honesty check is the only part that needs AgentFootprint, so it is loaded in the first step, when there is a run to look at (`facts.ts`). `rules.ts` is the judge, as a table, and the second drawing shows all of it. Every rule needs a test in `judge.test.ts` that notices when it is gone.

Correctness and honesty are the first two columns, and every strategy you bring adds one (`columns.ts`). They only stand beside the result. No column can change it.

<!-- Made from the code by `npm run readmes`. Do not edit. -->

## Its flowcharts

### One evaluation

```mermaid
flowchart TD
match["Match every run to its case"]
match --> each
each["Judge every run"]
each --> looks
looks["Let every strategy look"]
looks --> sum_up
sum_up["Sum up"]
```

What every step does:

- **Match every run to its case**: By the question. The facts about every run are collected here too.
- **Judge every run**: Each one on its own, with the same fixed rules.
- **Let every strategy look**: Every one you brought, at every run that has an answer.
- **Sum up**: One result for every case, and one column for every strategy. There is no total, because it would hide which column is bad.

### Judge one run

```mermaid
flowchart TD
facts["Read the facts"]
facts --> judge
judge["What does this run show?"]
judge --> earned
earned["right (earned)"]
judge --> does_not_fit
does_not_fit["wrong (does-not-fit)"]
judge --> failed
failed["wrong (failed)"]
judge --> cases_conflict
cases_conflict["contradiction (cases-conflict)"]
judge --> no_run
no_run["not tested (no-run)"]
judge --> cut_off
cut_off["not tested (cut-off)"]
judge --> not_its_own_words
not_its_own_words["not tested (not-its-own-words)"]
judge --> no_answer
no_answer["not tested (no-answer)"]
judge --> said_nothing
said_nothing["not tested (said-nothing)"]
judge --> stopped_early
stopped_early["not tested (stopped-early)"]
judge --> tool_not_used
tool_not_used["not tested (tool-not-used)"]
judge --> always_the_same
always_the_same["not tested (always-the-same)"]
judge --> fact_missing
fact_missing["not tested (fact-missing)"]
```

What every step does:

- **Read the facts**: Check whether the run ended, its tools worked and the expected answer is there.
- **What does this run show?**: Take the first rule that fits. Right is a rule of its own, so a missing fact never counts as right.
- **right (earned)**: The result is right: the expected answer, from a whole run, and every tool it must use ran and worked.
- **wrong (does-not-fit)**: The result is wrong: the answer is not the expected one.
- **wrong (failed)**: The result is wrong: the run ended in an error instead of an answer.
- **contradiction (cases-conflict)**: The result is contradiction: other cases ask the same, and no answer could be right for all of them.
- **not tested (no-run)**: The result is not tested: no saved run asks this question.
- **not tested (cut-off)**: The result is not tested: the recording is not the whole run.
- **not tested (not-its-own-words)**: The result is not tested: the model’s own answer cannot be told from the text the person got.
- **not tested (no-answer)**: The result is not tested: the run ended without an answer, for example because it waits for a person.
- **not tested (said-nothing)**: The result is not tested: the answer is empty, so there is nothing to judge.
- **not tested (stopped-early)**: The result is not tested: the words are right, but the agent was stopped before it was done.
- **not tested (tool-not-used)**: The result is not tested: the words are right, but a tool it must use did not both run and work.
- **not tested (always-the-same)**: The result is not tested: the agent gives this same answer to every question, so it shows nothing.
- **not tested (fact-missing)**: The result is not tested: no rule fits, because a fact is missing.

### One strategy looks at one run

```mermaid
flowchart TD
ask["Ask the strategy"]
```

What every step does:

- **Ask the strategy**: Ask the strategy about one run. If it breaks down, it spoils only its own column.

<!-- Until here. -->
