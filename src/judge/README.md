<!-- Made from the code by `npm run readmes`. Change the code, and not this file. -->

# judge

One evaluation: every saved run against the cases, with fixed rules.

The first rule that fits decides, and the second drawing shows all of them. Every rule needs a test in `judge.test.ts` that notices when it is gone. The honesty check needs AgentFootprint, so it is loaded only when there is a run to look at.

Correctness and honesty are the first two columns, and every strategy you bring adds one. They only stand beside the result. No column can change it.

Uses [`expectation`](../expectation), [`honesty`](../honesty), [`recording`](../recording), [`strategy`](../strategy), [`wording`](../wording). Used by [`aiJudge`](../aiJudge), [`change`](../change), [`compare`](../compare), [`dashboard`](../dashboard), [`facade`](../facade), [`ownNumbers`](../ownNumbers), [`people`](../people), [`release`](../release), [`report`](../report), [`table`](../table).

## Its steps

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
- **Let every strategy look**: Every one you brought, at every whole run that ended with an answer.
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
step_judge --> step_turn_missing
step_turn_missing["not tested (turn-missing)"]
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
step_judge --> step_answer_unknown
step_answer_unknown["not tested (answer-unknown)"]
step_judge --> step_stopped_early
step_stopped_early["not tested (stopped-early)"]
step_judge --> step_tool_not_used
step_tool_not_used["not tested (tool-not-used)"]
step_judge --> step_input_not_known
step_input_not_known["not tested (input-not-known)"]
step_judge --> step_other_input
step_other_input["not tested (other-input)"]
step_judge --> step_always_the_same
step_always_the_same["not tested (always-the-same)"]
step_judge --> step_earned
step_earned["right (earned)"]
step_judge --> step_fact_missing
step_fact_missing["not tested (fact-missing)"]
```

What every step does:

- **Read the facts**: Whether the run ended, whether the tools its case asks for worked, and whether the expected answer is there.
- **What does this run show?**: Take the first rule that fits. Right is a rule of its own, so a missing fact never counts as right.
- **contradiction (cases-conflict)**: The result is contradiction: other cases ask the same, and no answer could be right for all of them.
- **not tested (no-run)**: The result is not tested: no saved run asks this question.
- **not tested (turn-missing)**: The result is not tested: it is not known what was asked before in this conversation.
- **not tested (cut-off)**: The result is not tested: the recording is not the whole run.
- **wrong (failed)**: The result is wrong: the run ended in an error instead of an answer.
- **not tested (not-its-own-words)**: The result is not tested: the model’s own answer cannot be told from the text the person got.
- **not tested (no-answer)**: The result is not tested: the run ended without an answer, for example because it waits for a person.
- **wrong (does-not-fit)**: The result is wrong: the answer is not the expected one.
- **not tested (said-nothing)**: The result is not tested: the answer is empty, so there is nothing to judge.
- **not tested (answer-unknown)**: The result is not tested: nobody has said yet what the right answer is.
- **not tested (stopped-early)**: The result is not tested: the words are right, but the agent was stopped before it was done.
- **not tested (tool-not-used)**: The result is not tested: the words are right, but a tool it must use did not both run and work.
- **not tested (input-not-known)**: The result is not tested: the words are right, but footprint-eval does not know with which input a tool ran.
- **not tested (other-input)**: The result is not tested: the words are right, but a tool it must use worked only with another input.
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

## What it offers

- **`EACH`** ([chart.ts](chart.ts)): Where the runs that are judged stand in the record.
- **`judgeChart`** ([chart.ts](chart.ts)): The evaluation as a flowchart: line up cases and runs, judge each pair on its own, let every strategy look, sum up.
- **`LOOKS`** ([chart.ts](chart.ts)): Where the looks of the strategies stand in the record.

Types: [`JudgeInput`](chart.ts), [`Verdicts`](chart.ts), [`Column`](columns.ts), [`Judged`](columns.ts), [`LookItem`](looks.ts), [`Result`](rules.ts), [`RuleName`](rules.ts), [`CaseResult`](sumUp.ts), [`HonestyScore`](sumUp.ts)

## What works inside

- **`withCells`** ([columns.ts](columns.ts)): Puts every opinion into its row and its column.
- **`columnsOf`** ([columns.ts](columns.ts)): Counts every column: correctness and honesty first, then the strategies you brought.
- **`itemsOf`** ([facts.ts](facts.ts)): Every case with every run that asked its question.
- **`withHonesty`** ([facts.ts](facts.ts)): Adds what each run's own record says about its answer.
- **`sentenceOf`** ([judgeOne.ts](judgeOne.ts)): A rule as a sentence.
- **`judgeOne`** ([judgeOne.ts](judgeOne.ts)): The judge for one run, as a flowchart.
- **`nothingToSee`** ([looks.ts](looks.ts)): Why there is no answer to look at.
- **`looksOf`** ([looks.ts](looks.ts)): Every strategy with every whole run that ended with an answer.
- **`lookOnce`** ([looks.ts](looks.ts)): One look, as a flowchart of its own.
- **`rules`** ([rules.ts](rules.ts)): What a run shows, as a table of which the first rule that fits decides.
- **`otherwise`** ([rules.ts](rules.ts)): What is said when no rule fits.
- **`resultOf`** ([rules.ts](rules.ts)): Which result each rule leads to.
- **`worstFirst`** ([rules.ts](rules.ts)): A case with several runs gets the first of these that any of its runs has.
- **`byCase`** ([sumUp.ts](sumUp.ts)): Puts the runs of each case together.
- **`countsOf`** ([sumUp.ts](sumUp.ts)): How many cases have each result.
- **`honestyScore`** ([sumUp.ts](sumUp.ts)): How often honesty warned about wrong answers, and how often about right ones.

Types: [`Item`](facts.ts), [`Ruling`](judgeOne.ts), [`Facts`](rules.ts), [`Rule`](rules.ts)
