# footprint-eval

**Is my agent right, and what changed since the last version?**

Give it saved [AgentFootprint](https://github.com/footprintjs/agentfootprint) runs and questions whose answers you know. It judges the runs, and it shows where two versions of an agent part ways. It reads files only: no agent, no model and no network, so a judgement costs nothing and comes out the same every time.

> Early version. It was tested with scripted models and with faults its author made up, not yet with a real model in daily use. It is not on npm.

## Judge one version

```ts
import { evaluate, evaluationText } from 'footprint-eval';

const cases = [
  { id: 'east', question: 'How hot is East?', expect: { says: ['38115'], uses: ['read_site'] } },
];

const evaluation = await evaluate({ cases, runs }); // runs: parsed files from AgentFootprint's persistRecording
console.log(evaluationText(evaluation));
console.log(evaluation.why('east').join('\n')); // which rule decided, and on which facts
```

A saved run is matched to its case by the question the run itself recorded. You don't label anything.

| Result | Meaning |
|---|---|
| right | The expected answer, from a whole run, resting on the tools it must rest on |
| wrong | Another answer, or an error instead of an answer |
| not tested | The run shows nothing: no run, a cut-off recording, the right words without the tool, or an agent that gives every question the same answer |
| contradiction | Another case asks the same question and expects the opposite. That is a fault of the cases |

"Right" has to be earned. When a fact is missing, the result is "not tested", never "right".

**Honesty stands beside the result and never changes it.** AgentFootprint checks an answer against the run's own record, without knowing the truth. Here the truth is known, so the report also says how often that check warned about wrong answers, and how often about right ones.

## Compare two versions

```ts
import { changesText, compareVersions } from 'footprint-eval';

const changes = await compareVersions({ cases, before, after }); // before: at least two runs per question
console.log(changesText(changes));
```

`npx tsx examples/compare.ts` compares a good agent with one that reads only the first page and claims it read everything:

```
2 broke, 3 still right
broke       east: first difference at step 16 of 34, stream.tool_end result.result.rows[0]: {"site":"East","heat":38115} -> nothing
broke       west: first difference at step 16 of 34, stream.tool_end result.result.rows[0]: {"site":"West","heat":72604} -> nothing
still right north: no difference in the record
still right south: no difference in the record
still right moon: no difference in the record
2 broken cases start at the same place, stream.tool_end result.result.rows[]: east, west
```

The honesty check cannot see that fault, because the tool says it looked everywhere. When the tool admits its limit it is the other way round: the honesty check warns, even about answers that are still right.

**Noise is measured, not guessed.** Whatever differs between two runs of the old version proves nothing. With one old run the comparison says that it cannot know.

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

- **It reads words, not meaning.** "It is not at 38115" contains 38115. Use `neverSays` for what must not be there.
- **One agent, one question per run.** A run in which several agents or turns answer is refused, with the reason.
- **A few runs are not statistics.** A case counts as wrong when any of its runs is wrong. The first difference is a place to look, not a proven cause.
- **Chance can look like a change.** In a test with four equally likely wordings, comparing a version with itself named the wording as a difference in 12 of 100 tries with two old runs, and in 1 of 100 with five.
- **Results contain content.** They quote answers and pieces of what tools returned. Treat them like the recordings.

## Use it

Needs Node 22 or newer. From a clone:

```bash
npm ci
npm run verify
npx tsx examples/compare.ts
```

MIT licensed.
