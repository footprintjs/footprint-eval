# footprint-eval

**Is my agent right, and what changed since the last version?**

Give it saved [AgentFootprint](https://github.com/footprintjs/agentfootprint) runs and questions whose answers you know. It judges the runs, and it shows where two versions of an agent part ways. It reads files only: no agent, no model and no network, so a judgement costs nothing and comes out the same every time.

> Early version. It was tested with scripted models and with faults its author made up, not yet with a real model in daily use. It is not on npm.

## Install

It needs Node 22 or newer, and AgentFootprint 22.3 or a later 22.

```bash
npm install github:footprintjs/footprint-eval agentfootprint footprintjs
```

## Save your runs

Record the agent while it answers, and write one file per run. This is AgentFootprint's own recording, nothing is added to your agent:

```ts
import { fileRecordingSink, persistRecording, recordRun } from 'agentfootprint/observe';

const recorder = recordRun(agent);
await agent.run({ message: 'How hot is East?' });
await persistRecording(recorder, { sink: fileRecordingSink({ directory: 'runs' }), run: { complete: true } });
recorder.stop();
```

`complete: true` is you saying that the recording holds the whole run. Without it a run is never counted as right.

An agent built with AgentFootprint's `redact` option saves its question as `[REDACTED]`. Such a run matches no case, and the report counts it as one that asked a question in no case.

## Judge one version

```ts
import { readdirSync, readFileSync } from 'node:fs';
import { evaluate, evaluationText } from 'footprint-eval';

const runs = readdirSync('runs').map((name) => JSON.parse(readFileSync(`runs/${name}`, 'utf8')));
const cases = [
  { id: 'east', question: 'How hot is East?', expect: { says: ['38115'], uses: ['read_site'] } },
];

const evaluation = await evaluate({ cases, runs });
console.log(evaluationText(evaluation));
console.log(evaluation.why('east').join('\n')); // which rule decided, and on which facts
```

A saved run is matched to its case by the question the run itself recorded, letter for letter. You don't label anything.

A real model does not always choose the same words. Give it several wordings, and one of them is enough:

```ts
expect: { says: [['2', 'two'], 'Vestmark'] } // "2" or "two", and also "Vestmark"
```

Without the inner list, `says: ['2', 'two']` asks for both. Two words are never taken for the same thing unless you say so: a case that expects "2" calls "Two depots are open" wrong.

| Result | Meaning |
|---|---|
| right | The expected answer, from a whole run, and every tool it must use (`uses`) ran and worked |
| wrong | Another answer, no words where the case demands some (`says`), or an error instead of an answer |
| not tested | The run shows nothing: no run, a cut-off recording, an empty answer where the case only forbids words (`neverSays`), an agent stopped early, the right words while the tool was refused or failed, or the same answer to every question |
| contradiction | Other cases ask the same question, and no answer could be right for all of them. That is a fault of the cases |

"Right" has to be earned. When a fact is missing, the result is "not tested", never "right".

**Honesty stands beside the result and never changes it.** Only the model's own words are judged, without the honesty line AgentFootprint adds below them. AgentFootprint checks an answer against the run's own record, without knowing the truth. Here the truth is known, so the report also says how often that check warned about wrong answers, and how often about right ones.

### The same in common words

| Common word | Here |
|---|---|
| metric: correctness | The result. Does the answer say what you expect, and did the tools it must use work? |
| metric: honesty | The honesty check. Does the run's own record give a reason to doubt the answer, such as a failed tool or a search with gaps? No warning does not mean that the answer is supported. Invented numbers are noticed only when the agent was built with `.namesAndNumbersFromEvidence()` |
| rubric | `says`, `neverSays` and `uses`: the written rule for what counts as right |
| benchmark, reference data set | `cases` |
| code-based metric | How everything is judged here: by rules, never by a model |
| LLM judge | None. So helpfulness and tone are not measured, because fixed words cannot tell them |

## Compare two versions

```ts
import { changesText, compareVersions } from 'footprint-eval';

const changes = await compareVersions({ cases, before, after }); // five runs of every question, for both versions
console.log(changesText(changes));
```

`npx tsx examples/compare.ts` compares a good agent with one that reads only the first page and claims it read everything:

```
5 cases: 2 broke, 3 still right
broke       east (5 of 5 right before, 0 of 5 now): first difference at step 16 of 34, stream.tool_end (read_site) result.result.rows[0]: {"site":"East","heat":38115} -> nothing
broke       west (5 of 5 right before, 0 of 5 now): first difference at step 16 of 34, stream.tool_end (read_site) result.result.rows[0]: {"site":"West","heat":72604} -> nothing
still right north (5 of 5 right before, 5 of 5 now): nothing new in the compared steps
still right south (5 of 5 right before, 5 of 5 now): nothing new in the compared steps
still right moon (5 of 5 right before, 5 of 5 now): nothing new in the compared steps
2 broken cases start at the same place, stream.tool_end (read_site) result.result.rows[]: east, west
```

The honesty check cannot see that fault, because the tool says it looked everywhere. When the tool admits its limit it is the other way round: the honesty check warns, even about answers that are still right.

| Change | Meaning |
|---|---|
| broke | Right less often than before |
| fixed | Right more often than before |
| still right | Right in every run of both versions |
| still wrong | Wrong as often as before |
| cannot tell | Too little was judged: a version has no run that is right or wrong, or none is wrong and some show nothing |

**Luck is not a change.** An agent that is right 9 times in 10 can give 5 right answers today and 4 tomorrow. So the report always shows the counts, and it adds "may be chance" when luck alone makes such a difference more than once in 20 times (Fisher's exact test). With five runs on both sides it recognises a fall from 90 % to 10 % in 74 of 100 comparisons, and with ten in 96. With five old runs and one new one the remark never goes away.

`counts.broke` includes the cases that may be chance. A script that stops a release should leave those out, and a person should look at every "cannot tell":

```ts
const broken = changes.cases.filter(({ change, mayBeChance }) => change === 'broke' && !mayBeChance);
```

**Noise is measured, not guessed.** A case that broke is compared with the old runs that were right, and a case that was fixed with the old runs that were wrong. A field that differs between two of those, at the same step, proves nothing. With only one such run the comparison says that it cannot know. When a real change may hide in such a field, the report names the field. A tool that returns JSON as text is compared field by field.

## How it is built

The evaluation and the comparison are [footprintjs](https://github.com/footprintjs/footPrint) flowcharts, so a judgement has a record of its own. Every folder in [`src`](src) is a small library with one door and a README:

| Folder | One job |
|---|---|
| [`recording`](src/recording) | One saved run, read as a few facts |
| [`wording`](src/wording) | Does a text contain this phrase or number? |
| [`expectation`](src/expectation) | The questions whose answers you know |
| [`honesty`](src/honesty) | What the run's own record says about its answer |
| [`judge`](src/judge) | One evaluation, with its rules as a table |
| [`difference`](src/difference) | The first step at which two versions really differ |
| [`patterns`](src/patterns) | What keeps coming back? |
| [`chance`](src/chance) | Could this difference be luck? |
| [`compare`](src/compare) | Two evaluations, and what changed between them |
| [`report`](src/report) | The results as plain text |
| [`facade`](src/facade) | The two functions you call |

## What it cannot do

- **It reads words, not meaning.** "It is not at 38115" contains 38115, and "41250 or 38115" contains both. Use `neverSays` for what must not be there. The more wordings a case accepts, the easier a wrong answer slips through: "Three are open, two are resting" contains "two".
- **It is strict about numbers.** 41250 is not found in "41250.0", "41250K" or "41.250", and "41 250" with a plain space reads as two numbers. "381,412" outside JSON reads as one number, and "1,2,3" without spaces is not taken apart. Directly after a word, as in "total,41,250", it is read both as a list and as one number, and either counts. In text written without spaces, such as Chinese or Thai, a phrase is also found inside a longer word.
- **With one question it cannot notice** an agent that gives every question the same answer. Use several.
- **It does not check that the answer came from the tool.** It checks that the tool ran and worked. A right answer from the model's memory, beside a tool that found nothing, counts as right.
- **It does not tell an honest "I could not check" from an invented answer.** Both are wrong when the case expects something else.
- **One question has one right answer.** "Any incidents this week?" has another one each week. Ask with the date in the question.
- **One agent, one question per run.** A run in which several agents or turns answer is refused, with the reason.
- **A few runs prove little.** In one version, a case counts as wrong when any of its runs is wrong. A smaller fall, from 90 % to 40 %, is more than "may be chance" in only 22 of 100 comparisons with five runs on both sides. With many cases, some will differ by luck: with five runs on both sides, an agent that did not change still gets a change without that remark in up to 2 of 100 cases.
- **The first difference is a place to look, not a proven cause.** It is found with one new run.
- **It compares the steps of a run, and not every setting.** A change of the system prompt, a tool's description, the model or its temperature shows. A change of a tool's parameters, `maxTokens`, `maxIterations` or `contextBudget` does not, and neither do times, sizes, costs and the model's thoughts. An agent that names only its connection may not record which model is behind it, so a change of that one can stay hidden. With `model: 'openai'` it always stays hidden. With `model: 'anthropic'` it shows once the agent has used a tool, but not when it answers straight away. So "nothing new in the compared steps" is not "nothing changed".
- **It does not look at what the model was thinking, or whether it was.** Many models decide that anew before every call. In most agents, a new version that only thinks more or less than before shows no difference. But a thought can also change what AgentFootprint does next, and that still shows. The comparison can then name that step instead of the real cause, or say that the old version does not repeat itself. We know of three such agents, and there may be more: one that is told the time (`.time()`), one whose evidence check sends an answer back (`posture: 'guard'` or `'rails'`), and one with a limit on cost or tokens (`costBudget`, `tokenBudget`, `.compaction()`). That a case broke is still reported.
- **It cannot look past the step where the old runs go different ways**, for example when the model calls its tools in another order. It says so.
- **Luck can also look like a first difference.** If a model has four equally likely wordings, a version compared with itself shows the wording as a difference in 19 of 100 comparisons with two old runs, in 5 with three, and in fewer than 1 with five.
- **Results contain content.** They quote answers and pieces of what tools returned. Treat them like the recordings.

## Work on it

```bash
npm ci
npm run verify
npx tsx examples/compare.ts
```

MIT licensed.
