# footprint-eval

**Is my agent right, and what changed since the last version?**

Give it saved [AgentFootprint](https://github.com/footprintjs/agentfootprint) runs and questions whose answers you know. It judges the runs, and it shows where two versions of an agent part ways. It reads files only: no agent, no model and no network, so a judgement costs nothing and comes out the same every time.

> Early version. It was tested with scripted models and with faults its author made up, not yet with a real model in daily use. It is not on npm.

## Install

It needs Node 22 or newer, and AgentFootprint 22.3 or newer.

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

| Result | Meaning |
|---|---|
| right | The expected answer, from a whole run, resting on the tools it must rest on |
| wrong | Another answer, or an error instead of an answer |
| not tested | The run shows nothing: no run, a cut-off recording, an empty answer, an agent stopped early, the right words while the tool was refused or failed, or the same answer to every question |
| contradiction | Another case asks the same question and expects the opposite. That is a fault of the cases |

"Right" has to be earned. When a fact is missing, the result is "not tested", never "right".

**Honesty stands beside the result and never changes it.** Only the model's own words are judged, without the honesty line AgentFootprint adds below them. AgentFootprint checks an answer against the run's own record, without knowing the truth. Here the truth is known, so the report also says how often that check warned about wrong answers, and how often about right ones.

## Compare two versions

```ts
import { changesText, compareVersions } from 'footprint-eval';

const changes = await compareVersions({ cases, before, after }); // before: at least two runs per question, better five
console.log(changesText(changes));
```

`npx tsx examples/compare.ts` compares a good agent with one that reads only the first page and claims it read everything:

```
2 broke, 3 still right
broke       east: first difference at step 16 of 34, stream.tool_end (read_site) result.result.rows[0]: {"site":"East","heat":38115} -> nothing
broke       west: first difference at step 16 of 34, stream.tool_end (read_site) result.result.rows[0]: {"site":"West","heat":72604} -> nothing
still right north: no difference in the record
still right south: no difference in the record
still right moon: no difference in the record
2 broken cases start at the same place, stream.tool_end (read_site) result.result.rows[]: east, west
```

The honesty check cannot see that fault, because the tool says it looked everywhere. When the tool admits its limit it is the other way round: the honesty check warns, even about answers that are still right.

**Noise is measured, not guessed.** A field that differs between two runs of the old version, at the same step, proves nothing. With one old run the comparison says that it cannot know. When a case broke and only such fields differ, it blames none of them and names them all, because the change may hide there.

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
| [`compare`](src/compare) | Two evaluations, and what changed between them |
| [`report`](src/report) | The results as plain text |
| [`facade`](src/facade) | The two functions you call |

## What it cannot do

- **It reads words, not meaning.** "It is not at 38115" contains 38115, and "41250 or 38115" contains both. Use `neverSays` for what must not be there.
- **It is strict about numbers.** 41250 is not found in "41250.0", "41250K" or "41.250", and "41 250" with a plain space reads as two numbers. In text written without spaces, such as Chinese or Thai, a phrase is also found inside a longer word.
- **With one question it cannot notice** an agent that gives every question the same answer. Use several.
- **One agent, one question per run.** A run in which several agents or turns answer is refused, with the reason.
- **A few runs are not statistics.** A case counts as wrong when any of its runs is wrong. The comparison takes one new run with the result of its case. The first difference is a place to look, not a proven cause.
- **It cannot look past the step where the old runs go different ways**, for example when the model calls its tools in another order. It says so.
- **Chance can look like a change.** In a test with four equally likely wordings, comparing a version with itself named the wording as a difference in 19 of 100 tries with two old runs, in 7 with three, and in 1 with five.
- **Results contain content.** They quote answers and pieces of what tools returned. Treat them like the recordings.

## Work on it

```bash
npm ci
npm run verify
npx tsx examples/compare.ts
```

MIT licensed.
