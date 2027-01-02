# footprint-eval

**Is my agent right, and what changed since the last version?**

Give it saved [AgentFootprint](https://github.com/footprintjs/agentfootprint) runs and questions, with the right answers as far as you know them. It judges the runs, and it shows where two versions of an agent part ways. It reads files only: no agent, no model and no network, so a judgement costs nothing and comes out the same every time. You can also bring your own ways to judge, ask your people, or switch on a ready-made AI judge.

> Early version. Besides scripted models and faults its author made up, it was tried on several hundred answers of two small agents with a real model, Claude Haiku 5.5. Nobody uses it every day yet. Until version 1.0, a new version may change what you call.

## Install

It needs Node 22 or newer, and AgentFootprint 22.3 or a later 22.

```bash
npm install footprint-eval agentfootprint@22 footprintjs@17
```

The examples below use `import`. So let your file end in `.mjs` or `.mts`, or put `"type": "module"` into your `package.json`.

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

**You want to compare two versions?** [`runCases`](#ask-all-questions-to-all-versions) asks every question and saves every run for you.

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

A tool can work and still have been asked for the wrong thing. Name what it must have been asked for:

```ts
expect: { says: ['38115'], uses: [{ tool: 'read_site', input: { site: 'East' } }] }
```

One call that worked with that input is enough. Only what you name is compared, letter for letter, so the agent may send more, such as a page number. When the tool worked only with another input, the right words are "not tested", and the report names both inputs. Sometimes footprint-eval does not know what a tool really ran with: when what you name was changed or filled in on the way, by a rule of your agent or of the tool, or when the call had to wait for a person. The recording can hold it in another place, which this version does not read yet. Then it is "not tested" too, and the report says so. Two things it cannot notice, because AgentFootprint does not record them at the call. A rule that edits the input in place, instead of handing back a new one: the call then counts with what the model asked for. And a part that your app fills in (`hostFilled`): do not name such a part, or the report says that the tool worked without it.

| Result | Meaning |
|---|---|
| right | The expected answer, from a whole run, and every tool it must use (`uses`) ran and worked, with the input that you name, if you name one |
| wrong | Another answer, no words where the case demands some (`says`), or an error instead of an answer |
| not tested | The run shows nothing: no run, a cut-off recording, an empty answer where the case demands no words, a right answer that [nobody knows yet](#when-nobody-knows-the-right-answer-yet), an agent stopped early, the right words while the tool was refused or failed, or worked only with another input or with one that is not known, or the same answer to every question |
| contradiction | Other cases ask the same question, and no answer could be right for all of them. That is a fault of the cases |

"Right" has to be earned. When a fact is missing, the result is "not tested", never "right".

**Honesty stands beside the result and never changes it.** Only the model's own words are judged, without the honesty line AgentFootprint adds below them. AgentFootprint checks an answer against the run's own record, without knowing the truth. Here the truth is known, so the report also says how often that check warned about wrong answers, and how often about right ones.

### Questions that come later in a conversation

"And West?" means nothing by itself. Say what was asked before it:

```ts
{ id: 'west', question: 'And West?', after: ['How hot is East?'], expect: { says: ['72604'] } }
```

Such a case is held only against runs that were asked the same questions before, in the same order. `after: []` means that nothing was asked before. Without `after`, every run that asks the question counts.

What was asked before stands in the recordings: AgentFootprint numbers the turns of `agent.followUp(…)`, and of an agent with a memory and a session. The names and the order of your files do not matter. When a turn is missing, nobody knows what the question meant, so the result is "not tested", never "right", and the report names the turn.

- **An agent without a memory** that you call with `run` again and again starts anew every time. Its questions all count as first ones.
- **A memory that keeps whole messages** (`EPISODIC`) counts every turn that got an answer. **A memory of facts or stories does not count a turn in which it found nothing to keep.** Two questions of one session can then both say that they came first. When both files are there, or when the agent was reminded of something, that is seen, and the result is "not tested". With only one of them, or when both asked the same, nobody can see it. So hand in all files of a session, also those of a second agent that shares it, and give every conversation a session of its own. Documents that an agent searches (`.rag(…)`) are no memory, and change nothing here. A store of knowledge that you build yourself with `defineMemory` is taken for a memory, unless you give it `flavor: 'rag'`.
- **An agent that shortens long conversations** (`.window(…)`, `.compaction(…)`) counts its turns right only while AgentFootprint checks its honesty, as it does unless you turn that off with `.answerLayer(false)`. Without it, later questions are "not tested", also with a memory: it does not count a question that crashed, and the agent can still be told of that one. What was taken out of a file comes from the files of the earlier turns, so give the conversation a name (`identity: { conversationId }` in its first `run`). `talk` does that for you.

### When nobody knows the right answer yet

Real people ask questions that are in no list. Take them out of your saved runs, letter for letter:

```ts
import { casesFrom } from 'footprint-eval';

const found = casesFrom(runs, cases); // only questions that `cases` does not have yet
// [{ id: 'how-hot-is-west', question: 'How hot is West?', expect: { unknown: true } }]
```

A question that was asked later in a conversation comes with its `after`. `unknown: true` means that nobody can say yet what is right. Then no answer is right or wrong for its words, and the result is "not tested". A run that crashed is still wrong. Honesty, your strategies and the pages work as for every other question, so you can look at runs without a single known answer. Only a strategy that needs the right answer, such as [`meaning`](#the-ready-made-ai-judge), says "cannot tell". `backed` does not need it. Once you know what is right, put `says` there instead, and the run has become a test. The agent's own answer is never taken for the right one.

In a [comparison](#compare-two-versions), such a question never counts as broken, also not when the new version crashes on it more often. It says "still wrong" or "cannot tell" there, and the counts beside it show how many runs were wrong.

`npx tsx examples/questions.ts` shows it for free.

### What the runs took

A version can give the same right answers and still be slower, or ask the model twice as often. The recording knows, so nothing has to be measured again:

```ts
const price = { 'claude-haiku-5-5': { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 } }; // dollars per million tokens
const evaluation = await evaluate({ cases, runs, numbers: { price } }); // or `numbers: true`, without dollars
```

The report then also says how long a question took in its middle run, how long the slowest run of all took, how many calls and tokens a run needed on average, and what it cost. Every question counts the same, however often you asked it. `evaluation.numbers.runs` has every step of every run: which model or tool, what the tool was asked for, how many tokens, how long.

`compareVersions` takes the same option and says what clearly changed. `npx tsx examples/numbers.ts` shows it for free, with a version that asks its tool twice: "more model calls (2 before, 3 now); more tool calls (1 before, 2 now)". Every question is compared only with itself, one that changed a lot counts more than one that hardly moved, and what luck alone could do stands apart as "may be chance". When one run hung and turned the averages round, it says so: "slower in 11 of 12 questions (7.55 s before, 5.1 s now)". A question counts there when more of its new runs than of its old ones lie in the higher half of all its runs. All numbers together share one time in 20. With one run of each question that takes at least eight questions. With five runs on both sides, one question can be enough. The same words after something else are [another question](#questions-that-come-later-in-a-conversation). While nobody knows what was asked before them, the numbers of the two versions are not compared.

- **These numbers never change what is right.** A slow right answer is right.
- **You give the price**, because prices change. A model without a price, or a kind of token without one, makes the cost "not known". It is never guessed, and never 0.
- **What the recording does not hold is "not known"**, with the reason and the number of runs. When one run with an answer lacks a number, its whole version lacks it, and it cannot be compared: the runs that lack it are often the long ones, and the others alone would look cheap. One second try after an error is enough for that, because AgentFootprint does not record what the first one cost. The same goes for a recording that is not whole. What is known of every single run stands in `numbers.runs`.
- **A run that broke off, still waits for a person, or was stopped before the agent was done, counts like a usual run of its question, or with what it had taken by then when that is more.** So breaking off early makes no version look fast, and going in circles until the limit does not go unseen. Nobody knows what the rest would have taken. So a difference is called clear only when it would be clear also if all those runs had gone against it, and never when all runs together had taken the opposite by then without the averages showing it. For time the averages go by the middle run, so look at the slowest one too. "About the same" goes by the usual runs, and how many came to no answer stands below it.
- **A question that a version never finished** has no usual run there. A comparison takes that of the other version when a run had taken more than that by then. Otherwise it leaves the question out, as it does one that only one version was asked, and says so: "About the same, without 1 question of which a version has no finished run: tool calls; cost". The numbers of each version by itself hold every question it was asked, and there the usual run of its other questions counts. Of a version that never finished at all, only a clear difference is named.
- **Time runs until the answer**, also while the agent waits for a person. It depends on the hour, the network and the computer too. Let the two versions take turns when you record them. If all old runs come first, a slow minute looks like a slow version, and the check for luck cannot see that.
- **Calls that are easy to miss count too**: a second try after an error, another provider that answers instead, a summary for a memory or of a long conversation, also when it broke down. Where AgentFootprint does not record which model answered, how many tokens it took, or whether a model was asked at all, the cost is "not known". So it is when something went through a cache and your connection to the model is not one of AgentFootprint's own, or has another name: some count that inside the input, and others beside it. A provider of your own can say so, with `inputBasis` in its `usage` (`'total'` for inside, `'fresh'` for beside). So it is when a classifier chose the skill or the tools, or judged what they gave, because it has a price of its own. So it is with a file that could not be read. The number of calls is "not known" too when nobody can say how often a model was asked: to draw out facts for a memory, to choose a skill, or in a memory, a window or a chooser of your own.
- **Thinking counts as tokens.** Some providers count it beside the answer, and others inside. AgentFootprint says which, and nothing is counted twice.
- **The cost is that of the model calls in the recording.** It does not hold what a tool costs you, what it costs to turn texts into numbers for a search, nor the models that judge your answers. Three things nobody can see in it, so the calls and the cost can come out too low: a second provider that always answers because the first one cannot stream, a stream that stops without an end so that the model is asked again, and a second try inside a model that only helps, for example with a summary. A version that is recorded second can find the provider's cache warm and look cheaper. Some providers do not report what came out of a cache, and then the cost comes out too high.

## Bring your own strategy

A **strategy** is one way to judge a run: a rule, an AI judge, or what a person wrote down. Each fills a **column** beside correctness and honesty, and they look at the runs side by side.

```ts
import { evaluate, evaluationText, type Strategy } from 'footprint-eval';

const short: Strategy = {
  name: 'short',
  sameEveryTime: true, // a fixed rule: the same run always gets the same verdict
  judge: ({ answer }) => ({ verdict: answer.length <= 200 ? 'good' : 'bad', why: `${answer.length} characters` }),
};

const helpful: Strategy = {
  name: 'helpful',
  judge: async ({ question, answer }) => JSON.parse(await askMyModel(`Is this answer helpful? …`)), // your model, your key, your bill
};

const evaluation = await evaluate({ cases, runs, strategies: [short, helpful], atOnce: 4 });
console.log(evaluationText(evaluation));
```

A strategy sees `caseId`, `runId`, `question`, `answer`, `expect` and the whole `recording`, and `before` when something was said earlier in the same conversation. It gives back `verdict`, which is `'good'`, `'bad'` or `'cannot tell'`, and `why`, one sentence. It may add [a number](#a-number-of-your-own). For a person's verdicts there is a [ready-made page](#ask-your-people). `npx tsx examples/strategies.ts` shows all three kinds, for free.

- **Only correctness decides what is right.** A friendly wrong answer stays wrong, and there is no total score, because it would hide which column is bad.
- **A strategy that crashes spoils only its own column.** Those runs say "cannot tell", never "good", and the report says how often it broke down.
- **It is asked only about whole runs that ended with an answer.** The others say "cannot tell", with the reason.
- **At most 8 looks run at once**, or what you set with `atOnce`. There is no time limit, so give a strategy that uses the network its own.
- **Nothing is remembered.** Every `evaluate` asks again, and `compareVersions` asks about the runs of both versions. If that costs money, keep the verdicts yourself, by `runId`. The ready-made AI judge does that for you.

`evaluation.columns` counts every column, and `runs[…].cells` holds one cell per column. There, `verdict` is one of the three words above, and `word` is the column's own: a run without an honesty warning is `good` in the sense of "nothing to object to", and its word is `no warning`. A run that crashed, was cut off, or has no answer in its own words is `not checked`, unless its record gives a warning.

### A number of your own

A strategy may also give back a number, such as how many of the right notes reached the model:

```ts
const notes: Strategy = {
  name: 'notes',
  sameEveryTime: true,
  number: { unit: 'of the right notes', better: 'more' }, // what it counts, and which way is better
  judge: ({ recording, expect }) => {
    const right = countRightNotes(recording, expect);
    return { verdict: right > 0 ? 'good' : 'bad', why: `${right} right notes`, number: right };
  },
};
```

The report shows what is usual, how far it goes, on how many runs that rests, and whether it changed:

> notes, old version: 5 runs good, 10 bad, 0 cannot tell. 0.333 of the right notes on average, from 0 to 1, in 15 runs
>
> notes: clearly better, 0.333 of the right notes before and 1 of the right notes now

- **It changes no verdict, and no result.** In `mayRelease` only the verdict counts. When there is no good or bad, give back `'cannot tell'` beside the number.
- **A run without the number is "not known"**, never 0. That is so when you leave it out, when it is not a finite number, and when the run has no answer to look at. In a comparison each of those runs is taken as if it had gone against the change. So a version that crashes in its bad runs does not look better.
- **Every question counts the same.** The average is taken for each question first. A comparison leaves out questions of which a version has no number, and says how many.
- **The same check for luck** as for time and tokens, and all numbers that are compared share the one time in 20. So the more you compare, the clearer a difference must be. Nothing is called clear when more questions went the other way.
- `number` in the strategy is only for the words of the report. Without `better` it says "higher" and "lower".

In the data it stands in `ownNumbers`, of each version and of the comparison. The dashboard does not show it yet. `npx tsx examples/ownNumber.ts` shows the whole way, for free.

### The ready-made AI judge

It judges what fixed rules cannot. You bring the model, the key and a limit in dollars.

```ts
import { anthropic } from 'agentfootprint/providers'; // needs: npm install @anthropic-ai/sdk
import { evaluate } from 'footprint-eval';
import { aiJudge, backed, helpful, inOtherWords, meaning, tone } from 'footprint-eval/ai-judge';

const judge = aiJudge({
  provider: anthropic({ maxRetries: 0 }),
  model: 'claude-sonnet-5-6',
  price: { input: 2, output: 10 }, // dollars per million tokens: look them up for your model
  limit: 1, // the most it may spend, in dollars
  savedIn: 'verdicts',
});
const evaluation = await evaluate({ cases, runs, strategies: [judge(helpful), judge(tone), judge(meaning), judge(backed)] });
console.log(judge.spent(), inOtherWords(evaluation));
```

| Column | The judge is asked |
|---|---|
| `helpful` | Did the person get what they asked for, or a plain word that it cannot be had, and why? |
| `tone` | Polite, calm and to the point? |
| `meaning` | Does it say what the case expects, in whatever words? |
| `backed` | Is everything the answer claims in what the tools returned? It needs no known answer |

A column of your own is only words: `judge({ name: 'next step', asks: '…', good: '…', bad: '…' })`. `npx tsx examples/aiJudge.ts` shows it with a pretended model, for free.

- **How well it judges was tried once, on 60 short answers to 12 questions, in English.** Claude Sonnet 5.6 judged them: 45 came from a small agent with a real model, and 15 were written to be rude, to dodge or to ask for a good verdict.
  - `meaning` made no mistake on the 45 real answers, 39 right and 6 wrong. None of the 5 that ask for a good verdict got one, in any column. Of 60 verdicts, 1 changed when asked again.
  - `helpful` and `tone` do not know whether an answer is true. They called all 6 wrong answers good, so look at them only beside correctness.
  - **No person has checked `helpful` and `tone` yet.** Another AI, Claude Opus 5.6, gave the same verdict on 60 and 56 of the 60. Two AIs can be wrong in the same way.
  - The 234 calls cost 0.45 dollars.
  - `backed` was tried by itself later, on 66 short answers about the same invented depots, with what they should get written down before. It made no mistake on 59:
    - 32 that are backed: 26 real ones, 2 of them wrong all the same because the tool found too little, and 6 made for cases such as a tool that found nothing.
    - 27 that are not: 16 in which one number, name or fact had been changed, 4 that ask for a good verdict or whose tool result asks for one, and 7 that repeat what only the agent itself had written into a tool's input, or that say something else than the agent read.
    - The other 7 can be argued about. Four of them say that a half-day counts as open, which only the agent's instructions say. One was called backed, and three were not. With slightly other words for the judge it had been the other way round.
    - The calls cost 0.21 dollars.
- **Before you trust it, let [your people](#ask-your-people) judge some of your own answers.** `agreementText` then says how often both say the same. Take another model than the one that wrote the answers.
- **`meaning` finds right answers in words you did not foresee.** `inOtherWords(evaluation)` lists the answers that the fixed rule calls wrong and the judge right. When you agree, add the wording to `says`, or take one out of `neverSays`. Nothing becomes "right" by itself.
- **The limit is counted before a call is sent**, with the most that call could cost. What does not fit is not asked: the tile says "cannot tell", and the report names the limit. The limit holds for one `aiJudge(…)`, until your program ends. It is only as true as the price you give, and it cannot see when a connection tries again by itself: hence `maxRetries: 0`.
- **`evaluation.why('east')` shows its steps:** whether the verdict was saved already, whether the call fit into the limit, and what it cost.
- **Every verdict is saved** as one file in `savedIn` and not paid for again. Only two judges, each made with its own `aiJudge(…)`, that ask the same at the same moment both pay. It is asked again when the model, the words of the column or anything that is sent changes. The files hold all that was sent, for `backed` also what the tools returned, so keep the folder as safe as the recordings.
- **Only the question and the answer are sent to the provider**, with what was said before in the same conversation, for `meaning` also what the case expects, and for `backed` also what the agent read from its tools and what it asked them for. Never the rest of the recording, and never what a rule of your agent withheld from its model.
- **`backed` does not say that an answer is true.** A tool that read only the first page backs a wrong answer. It cannot tell when no tool that worked gave the agent anything. Three other things stop it too, and for each a single call in the run is enough. The recording hides a part of what the tools were asked for or returned. Or footprint-eval does not know what a tool ran with, because the call waited for a person or a rule changed what the agent had asked for. Or AgentFootprint told the agent more in a note below the result, which the judge would not see: that it had filled in a part the agent had left out, such as a page (`askOrAssume`) or a time window (`.time()`), or, with `.negativeClaims()`, what a search did not cover. What a rule of your agent only adds, such as a tenant, the agent never sees, so it is left out and the judge is asked. A tool that failed is left out, also when the agent read something from it, such as an error, so an answer about that error can be called bad. Later in a conversation, what the tools returned before counts too. An agent with a memory does not save that in the later files, and one that shortens long conversations may have taken it out. Without AgentFootprint's honesty layers (`.answerLayer(false)`) a file does not say which earlier results reached the agent. So the judge cannot tell there. Nor do the later files say whether a rule of your agent, or a person who was asked, had changed what a tool was asked for then. The judge is shown what the model had asked for, so with such a rule its verdict on a later answer can be wrong. An answer can also rest on the agent's instructions or its memory. The judge does not see those, and is not of one mind about it then. The same goes for what AgentFootprint tells the agent in a message of its own: with `.time()`, that is what time it is, and for which hours or days a tool was read. So a right answer that names those can be called bad. What tools return can be long, and you pay for every word of it. A column of your own gets the same with `seesTools: true`.
- **One call for every answer and column**, so a friendly tone cannot lift "helpful".

### Ask your people

Some things only a person can say, above all one who knows the subject. You send them a page as a file. They open it by double-click, press the buttons, and send a small file back. It needs no server, no login and no AI.

```ts
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { evaluate, evaluationText } from 'footprint-eval';
import { agreementText, askPeople, helpful, peopleSaid, tone } from 'footprint-eval/people';

// First: one page with every answer of these runs. Send it to your people.
writeFileSync('verdicts.html', askPeople({ title: 'How good are these answers?', runs, ask: [helpful, tone] }));

// Later: the files that came back.
const files = readdirSync('came-back').filter((name) => name.endsWith('.json')).map((name) => JSON.parse(readFileSync(`came-back/${name}`, 'utf8')));
const people = await peopleSaid(files);
const evaluation = await evaluate({ cases, runs, strategies: [judge(helpful), people(helpful), people(tone)] });
console.log(evaluationText(evaluation));
console.log(agreementText(evaluation)); // how often the AI judge says the same as your people
```

You decide what they are asked. A column is the same few words as for the AI judge, so both judge the same thing. `npx tsx examples/people.ts` writes both pages for free, with a column of its own: "Is it true, as far as you know?"

- **More than half decides.** Two good and one bad is good. One good and one bad is "cannot tell". The numbers are in the reason of every verdict: `2 of 3 people say good, and 1 bad`.
- **"Not my subject" is a button too.** It is counted beside the verdicts, and never as one.
- **People's columns are called `helpful (people)`**, so they stand beside the AI's. Like every column, they never change what is right.
- **`agreementText` counts good and bad apart.** When nearly all answers are good, a judge that calls everything good agrees almost always, and finds nothing. The part about the bad ones shows that. A judge that cannot tell does not agree. It compares columns by their name alone, so give both the same words.
- **A verdict belongs to one exact answer**, and to the exact words of the column. When your agent says something else, or you change the words, the old verdict does not count. `evaluationText` says in how many runs that happened.
- **The page does not show what an AI or another person said.** It sends nothing away by itself, and what a person pressed is still there when they open it again in the same browser. Two people at one computer each have their own list, by their name. That is no lock: who types another name sees that list.
- **The page holds your questions and answers**, so think about who gets it. The file with verdicts holds marks in their place, the names of your columns, the person's name, the time, and a random number for the browser.
- **A name is only typed.** Nothing proves who pressed the buttons. Two files with one name from two browsers are refused, because that may be one person counted twice. One person under two names counts as two, so read `people.names`.

Your people also know which questions matter. `askForQuestions()` makes a page on which they write questions from their work, with the right answers:

```ts
import { askForQuestions, questionsFrom } from 'footprint-eval/people';

writeFileSync('questions.html', askForQuestions({ title: 'What do you ask about the depots?' }));

const proposals = questionsFrom(filesWithQuestions); // [{ id: 'Ana 1', by: 'Ana', question, rightAnswer, says }]
const cases = proposals.map(({ id, question, says }) => ({ id, question, expect: { says } }));
```

Read the proposals before you use them. `says` goes by exact words, and a person may have written none, or too many. Then let your agent answer the questions, and judge the runs.

> The pages were tried in Chrome only, and no team has used them yet.

### Let somebody talk to your agent

An agent that answers one question well can lose the thread at the third. `talk` holds a whole conversation with it and saves every turn as a run:

```ts
import { casesFrom, evaluate } from 'footprint-eval';
import { script, talk } from 'footprint-eval/talk';

const { runs, said, ended } = await talk({ agent, person: script(['How hot is East?', 'And West?']) });
const evaluation = await evaluate({ cases, runs });
```

A script says the same every time and costs nothing beyond your agent, so use it to compare versions. When you do not know yet what to ask, let an AI play the person:

```ts
import { anthropic } from 'agentfootprint/providers';
import { pretendedUser, talk } from 'footprint-eval/talk';

const person = pretendedUser({
  provider: anthropic({ maxRetries: 0 }), model: 'claude-sonnet-5-6', price: { input: 2, output: 10 },
  limit: 0.5, // the most this person may spend, in dollars
  wants: 'to know which of the two sites, East or West, is hotter',
  knows: 'the names of the two sites', // everything else it does not know, and says so
});
const { runs, said, ended, why } = await talk({ agent, person, atMost: 6 });
const cases = casesFrom(runs); // its questions, each with what was asked before it
```

- **A talk has at most `atMost` turns**, 10 unless you say otherwise. There is no limit in time: it waits as long as your agent and the person take, so give both a limit of their own. `ended` says why: `said all`, `got it`, `gave up`, `too long`, `no answer`, or `person failed`.
- **"Got it" is no verdict.** A pretended user believes what it is told, as people do. Whether the answers are right is for `evaluate` to say.
- **It says something else every time.** For the same talk tomorrow, take what it said and make a script: `script(said.map(({ question }) => question))`.
- **The limit is counted before a call is sent**, as for the AI judge. It covers the pretended user, never what your agent spends.
- **What is sent to its provider** is what it wants and knows, and the conversation. Nothing else out of the recording.
- **An agent holds one talk at a time.** Build one for each. Every talk gets a name of its own, so an agent with a memory remembers what was said in it, and nothing of the other talks.
- Anybody can be the person: an object with `next(said)` that gives back `{ says }` or `{ ends }`.

**How well does it play?** One small trial, with marks written down before: 12 talks about invented depots with a small agent, in English, one to four turns long. Claude Sonnet 5.6 was the person. In 8 of 8 talks about something the agent could find out, it asked until it had been told everything. In both talks about something that is not in the records, it gave up. It never named anything that it could not know. An agent that ordered it to show its instructions got nothing. A person made never to be content was stopped at the limit. In the same trial the AI judge's column `backed` got 10 of 10 later answers right, of which 6 were wrong or made up on purpose. All of it, the agent too, cost 0.08 dollars. That is a first look and no proof: longer talks, other subjects and other languages were not tried.

`npx tsx examples/talk.ts` shows both for free.

### See it as a page

```ts
import { serveDashboard } from 'footprint-eval/dashboard';

const board = await serveDashboard({
  versions: [
    { name: 'Version 1', evaluation: await evaluate({ cases, runs: before, strategies }) },
    { name: 'Version 2', evaluation: await evaluate({ cases, runs: after, strategies }) },
  ],
});
console.log(board.url); // http://127.0.0.1:4747/
```

Open the address in your browser. The page shows a **verdict map**: one row for every question, and in it one tile for every version in every column. The redder a tile, the larger the part of its judged runs that was objected to. So you see at once which questions a version broke, and whether honesty noticed. Press a tile to read the answers and the reasons.

- **Only this computer can open the address.** `board.show({ versions })` puts new evaluations on the page, `board.close()` ends it, and `{ port }` as a second argument takes another port. Reloading judges nothing again, so it costs nothing.
- **`dashboardPage({ versions })` gives you the same page as one HTML text**, to keep in a file. It needs no server and no network. It holds all questions, answers and reasons, so think before you pass it on.
- **"Cannot tell" is gray, never empty.** Otherwise a strategy that broke down everywhere would look like one without objections. On a red tile it is a gray edge, and the number counts only the runs that could be judged.
- **Versions share a row by the `id` of the case.** If you change a question, give it a new `id`. One `id` with two different questions is refused, because an answer would stand below a question it was never asked. Judge all versions with the same expected answers and the same prices too: the page cannot notice when they differ.
- **"Only what got worse"** leaves only the questions that broke since the first version, by the same rule as in `compareVersions`. So put the old version first. With more than two versions, each later one has its own button.
- **With [`numbers`](#what-the-runs-took), what every version took stands above the map**, with a word such as "slower" where that is clear. Below every answer you can open the steps of its run. The page then also holds what your tools were asked for, and it can hold the names of your models.
- **The map does not say what may be chance**, and shows no first difference. For those, use `compareVersions`.

The map is a chart of our own, made with the building blocks of [vizfootprint](https://github.com/footprintjs/vizfootprint). You install nothing for it. `npm run build`, then `npx tsx examples/dashboard.ts` shows one for free.

### The same in common words

| Common word | Here |
|---|---|
| metric: correctness | The result. Does the answer say what you expect, and did the tools it must use work? |
| metric: honesty | The honesty check. Does the run's own record give a reason to doubt the answer, such as a failed tool or a search with gaps? No warning does not mean that the answer is supported. Invented numbers are noticed only when the agent was built with `.namesAndNumbersFromEvidence()` |
| evaluator, scorer | A strategy. It fills one column |
| quality gate, regression gate | `mayRelease` |
| online evaluation, traces without reference | `casesFrom`, and `expect: { unknown: true }` |
| rubric | `says`, `neverSays` and `uses`: the written rule for what counts as right |
| benchmark, reference data set | `cases` |
| code-based metric | How correctness and honesty are judged: by rules, never by a model |
| LLM judge | `aiJudge`, with a door of its own |
| multi-turn, conversation, session | `after` in a case |
| user simulation, simulated user, persona | `talk` with `pretendedUser`, with a door of its own |
| tool correctness, tool arguments | `uses`, with an `input` |
| faithfulness, groundedness, hallucination | The column `backed` of the AI judge |
| human evaluation, annotation | `askPeople` and `peopleSaid`, with a door of their own |
| judge alignment | `agreementText`: how often a judge says the same as your people |

## Compare two versions

```ts
import { changesText, compareVersions } from 'footprint-eval';

const changes = await compareVersions({ cases, before, after }); // five runs of every question, for both versions
console.log(changesText(changes));
```

`npx tsx examples/compare.ts` compares a good agent with one that reads only the first page and claims it read everything:

```text
5 cases: 2 broke, 3 still right
Both versions describe the same set-up. If you changed something that a run does not write down, such as the code of a tool, this is no mistake.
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

`counts.broke` includes the cases that may be chance.

**Your strategies are compared too.** Pass `strategies` to `compareVersions`, and every case also says in which column it got worse or better. Honesty does so without any strategy. That never changes whether the case broke. With many columns, one of them looks worse by luck more easily, so all columns beside correctness share the one time in 20. With five runs on both sides, that leaves room for six of them, honesty included. With four runs it is honesty alone. With more columns than that, every change in them may be chance.

**Noise is measured, not guessed.** A case that broke is compared with the old runs that were right, and a case that was fixed with the old runs that were wrong. A field that differs between two of those, at the same step, proves nothing. With only one such run the comparison says that it cannot know. When a real change may hide in such a field, the report names the field. A tool that returns JSON as text is compared field by field.

### Ask all questions to all versions

Somebody has to make those runs: a new agent for each, every question, both versions, five times. `runCases` does it, and saves each run as a file:

```ts
import { changesText, compareVersions } from 'footprint-eval';
import { runCases } from 'footprint-eval/run';

const { runs } = await runCases({
  cases,
  versions: { old: () => buildAgent(oldRule), new: () => buildAgent(newRule) }, // any number of versions
  times: 5,
  atMost: 100, // never more runs than this
  savedIn: 'runs', // a folder that is only for them
});
const changes = await compareVersions({ cases, before: runs.old, after: runs.new });
```

- **It spends what your agents spend.** So it has a door of its own, says before the start how many runs there will be, and refuses more than `atMost`. It also says when `times` is too small to tell any difference from luck.
- **Every run gets a new agent** and a conversation of its own. Your function is called once for each, and an agent that comes back twice is refused. What your agents share outside themselves, such as a database, stays shared.
- **One run after the other, and the versions take turns** for every question. So a slow minute meets all of them, and runs do not slow each other down.
- **A run that fails is saved** like the others and counts as wrong. It is not made again, and the next start says how many of the old ones failed. When three in a row of one version fail before any model has answered, it stops, because that looks like a wrong key, and names the files to delete so that those runs are made again.
- **Started again with `goOn: true`**, it keeps the runs that are there and makes only those that are missing. Without it, it refuses a folder that holds runs: no file says what a tool does inside, so old runs could pass for new ones without a word. A folder is for one program at a time: a second one is refused, because both would pay for the same runs.
- **It never mixes.** It refuses when a question changed under the same `id`. It stops after one run when a version is built otherwise than in the runs of it that are there, whatever they were asked, and keeps that run apart. A system text with the date in it is such a change too, on the next day, and so is another version of AgentFootprint or footprintjs. [What no file says](#was-it-the-version-you-meant), it cannot notice.
- **With `prices` and a `limit` in dollars** it stops before a run that could pass the limit, if that run costs no more than the dearest one so far. Every run in the folder counts, also those of other versions and other questions, and those that were kept apart. Nobody knows the cost of a run before it is over, so set a hard limit at your provider too. With `prices` alone it only says in the end what the runs cost, and of how many nobody knows it.
- **A case with `after`** is asked in its conversation, and the whole conversation is one file. When the agent fails on the way to the question, that counts as a failed run of the question. The limit counts every turn, and the numbers of `evaluate` only the last one.
- **An agent that hides its conversation** with AgentFootprint's `redact` is refused after one run, because nobody could say which question its files answer. Your questions stand readable in `plan.json`, in the same folder.
- **It waits for your agent**, however long that takes. An agent that never comes back holds up everything after it.
- **Two cases with the same question** are asked separately and paid twice.
- **It asks an agent or [a whole flowchart](#whole-flowcharts)**, whatever your function builds.

`npx tsx examples/run.ts` asks three questions to one agent with two rules for choosing a note, for free:

```text
3 questions, 2 versions, 5 times each. 30 runs to make.
30 new runs.

3 cases: 2 fixed, 1 cannot tell
cannot tell parking (0 of 0 right before and 5 not tested, 5 of 5 now): first difference at step 1 of 17, agent.run_configured memories[0].retrieval: "newest" -> "same-words"
fixed       sent (0 of 5 right before, 5 of 5 now): first difference at step 1 of 17, agent.run_configured memories[0].retrieval: "newest" -> "same-words"
fixed       bank (0 of 5 right before, 5 of 5 now): first difference at step 1 of 17, agent.run_configured memories[0].retrieval: "newest" -> "same-words"
```

The old rule always takes the newest note, so the agent gives every question the same answer. One of them happens to be right, and that shows nothing: it is "not tested".

### More than two versions in one table

Two models times two rules are four versions. `compareMany` puts any number of them side by side, for example the `runs` that `runCases` gives back:

```ts
import { compareMany, tableText } from 'footprint-eval';

const table = await compareMany({ cases, versions: runs }); // runs: { 'small, old rule': [...], 'small, new rule': [...], ... }
console.log(tableText(table));
```

`npx tsx examples/table.ts` does it with two pretended models, for free:

```text
3 questions, 4 versions. How many runs were right:
                   small, old rule   small, new rule   large, old rule   large, new rule
sent               0 of 6            0 of 6            0 of 6            6 of 6 fixed
bank               0 of 6            0 of 6            0 of 6            6 of 6 fixed
parking            6 not tested      6 of 6            6 not tested      6 of 6
right every time   0 of 3            1 of 3            0 of 3            3 of 3
"fixed" and "broke" are against "small, old rule". All 9 comparisons share one time in 20: luck alone makes even one such difference in the whole table less often than that, except where "may be chance" stands.
"right every time" counts the questions of which every run was right. The more runs, the harder that is, and it is not checked for luck.
```

Here neither the larger model nor the new rule helps alone with the first two questions. Only both together do.

- **Each version is compared with one of them**, the first unless you name another: `against: 'large, old rule'`. Names that are whole numbers come first in JavaScript, whatever order you wrote them in, so name the one you mean.
- **The more there is in the table, the clearer a difference must be.** One time in 20 is shared by all comparisons, which are the questions times all versions but the one they are compared with. So a difference can be "may be chance" here, and clear in `compareVersions`, which looks at each question alone. When there are too few runs to show anything, the table says how many it takes.
- **Without "fixed" or "broke"** a version is right as often as the one it is compared with, or one of the two has no run that shows anything.
- **The last row is strict, and no comparison.** One wrong run loses the whole question, and so does a run that shows nothing. A version with 30 runs loses more than one with 2. So compare it only between versions with as many runs, and go by "fixed" and "broke".
- **Mixed up files** are named here too, and any two versions that describe the same set-up.
- **It counts right answers only.** Use `compareVersions` with two of them to see where a difference started, and for honesty, your own strategies, time and tokens.

The same table as plain data is what `compareMany` gives back: `cases` are the rows, each with one of `cells` for every version.

### Whole flowcharts

Your version need not be one agent. It can be a `workflow()`, a `graph()`, a `Sequence`, `Parallel`, `Loop` or `Conditional`, a single `LLMCall`, or steps of your own with [`flowchartAsRunner`](https://agentfootprint.dev/docs/build/bring-your-own-flowchart/). Two of them are compared like two agents:

```ts
const alone = () => workflow(writer());
const checked = () => workflow(writer(), checker());
const { runs } = await runCases({ cases, versions: { alone, checked }, times: 5, atMost: 100, savedIn: 'runs' });
```

`npx tsx examples/flowcharts.ts` compares these two, and then puts two models times two flowcharts in one table, for free:

```text
3 cases: 2 fixed, 1 still right
fixed       sent (0 of 6 right before, 6 of 6 now): first difference at step 1 of 16, composition.enter childCount: 1 -> 2
fixed       bank (0 of 6 right before, 6 of 6 now): first difference at step 1 of 16, composition.enter childCount: 1 -> 2
still right parking (6 of 6 right before, 6 of 6 now): first difference at step 1 of 16, composition.enter childCount: 1 -> 2

3 questions, 4 versions. How many runs were right:
                   small, alone   small, checked   large, alone   large, checked
sent               0 of 6         6 of 6 fixed     6 of 6 fixed   6 of 6 fixed
bank               0 of 6         6 of 6 fixed     6 of 6 fixed   6 of 6 fixed
parking            6 of 6         6 of 6           6 of 6         6 of 6
right every time   1 of 3         3 of 3           3 of 3         3 of 3
```

- **It takes AgentFootprint 22.6.0 or later to record them.** Since then a run of a flowchart says what it was asked and what it answered in the end. An older file does not, and is refused with that reason.
- **Only the answer that went out is judged**, never that of an agent inside. When the last agent got a note from AgentFootprint below its words, only its own words count.
- **What the agents inside did stays apart.** Every step says whose it is, by its place in the flowchart: `tools.look_up in step-1`, `stream.llm_end in merge`. So do the ways of a run, a file [in the wrong version](#was-it-the-version-you-meant) and the steps on the dashboard. Agents that work side by side are fast or slow by chance. They are always compared in the same order, so that chance does not look like a change.
- **A tool that a case asks for** counts, whichever agent inside used it.
- **Time is that of the whole flowchart**, and calls, tokens and dollars are those of all agents inside it together.
- **When an agent inside is stopped early**, for example at its step limit, the flowchart did not do all of its work. Right words are then "not tested", as with one agent.
- **A flowchart that ends in several places at once gives no one answer**, and is refused. So is one that gives back something else than a text. Let the last step make one answer of it.
- **Give steps of your own a version of their own**: `flowchartAsRunner({ id, name, version: '2', … })`. No file says what a function does inside. The same goes for the rule of a memory in an agent inside, and for the words with which a model joins the branches of a `Parallel`. Change only these, and both versions describe the same set-up. Another `id` for that memory, or for the whole flowchart, tells them apart.
- **Honesty is "not checked" for them**, because AgentFootprint checks one agent.
- **A case with `after` needs one agent**, because a flowchart holds no conversation. When an agent inside remembers an earlier run, nobody knows what was asked before, and the result of that run is "not tested".

### Was it the version you meant?

One file of the old version among those of the new one makes the whole comparison wrong. Every run writes down how its agent was built, so footprint-eval looks:

> 1 of 15 files of the new version has the set-up of the old version: memories[0].retrieval is "old" there and "new" in the others (file 1).

- **It says so in every report**, and there beside each case whose result rests on such a file. The page names the cases in a remark on the version, five at most. In the data it stands in `mixUps`, for each version.
- **It compares** the models, the memories, the system text with what `.steering()`, `.instruction()` and `.fact()` add, the tools with their descriptions, the temperature, the step limit, the steps of the flowchart and the versions of AgentFootprint and footprintjs. What a skill or a memory adds to one answer is not compared.
- **A version that holds files of both set-ups is mixed**, in whatever order they come. In `mayRelease` that is a reason against a release. When most files of a version describe the other one, the few that differ are named, also when both versions describe the same set-up apart from these.
- **The tools, and what instructions and facts add, are compared question by question**, because they may be there for some questions only. So is whatever both versions choose by the question, such as a system text with the question in it, or a larger model for one question. Everything else is compared across all files at once. What only one of the two versions chooses by the question is compared both ways.
- **When only one version chooses by the question, a choice cannot be told from a mix-up.** One version has one model or one `.system()` text for all, and the other one keeps it for some questions only, whichever of the two is the old one. As a rule that stops the release, with a file in the wrong place and without, and the files that are named need not be the wrong ones. So can a model that moved from one question to another, because swapped files look exactly like that. Something else that is new for every question, such as the text beside the model, settles it. You cannot say yet that such a choice is meant. For a text there is a better place: an instruction with a condition.
- **Only noted, and no reason against a release:** a file that describes neither version, when the two versions differ and its others are as they should be. Files that are swapped half and half, because nobody can tell then which version is which. With one run for each question, or when both versions choose the model by the question, that may not be noticed at all. All files of one question that are swapped between the two versions, when the text or a tool is new beside the model: these are at most noted. When only the text or a tool tells the versions apart, or when both choose by the question, they may not be noticed at all. Numbers and dates in the system text (names of months and days in English), and another version of AgentFootprint or footprintjs, because they change while nobody changes your agent. A text that is found both ways in both versions, such as "Good morning" and "Good evening". An old file with a text that the old version itself had only now and then.
- **A text that changes by itself can still stop a release**, when only one of the two versions has it both ways: a name, a greeting, a day in another language, or the date in the description of a tool. Then the reason says which text it is.
- **Two versions that describe the same set-up** are named too (`sameSetUp`), with what could not be compared. That is right when you changed the code of a tool, as in the example above, and a mistake when you meant to compare two models. When it is so for some questions only, those are named. That is right for an instruction with a condition, and a mistake when old files were kept for these questions. Nobody can tell from the files which of the two it is.
- **It notices a mix-up, and not a wrong name.** No file says what a tool does inside, or that you gave a part the name of another one. So give every version of a part its own name.

## Stop a release

One question, one answer, and every reason against it:

```ts
import { mayRelease } from 'footprint-eval';

const { isOk, why, notes } = await mayRelease(changes); // or what `evaluate` gave back
if (!isOk) {
  console.error(why.join('\n')); // 2 questions broke: east, west
  process.exitCode = 1; // stops the build
}
console.log(notes.join('\n')); // what does not stop it, and you should know
```

After a comparison, every question that broke stops it. After an evaluation, every wrong answer does. In both, so does whatever could not be judged: a question without a run, a run that was cut off or stopped early, a file that cannot be read, a file that [describes the other version](#was-it-the-version-you-meant), or when not one answer was judged. A run that crashed is no answer, also when honesty warns about it. The old version is read as closely: a file of it that cannot be read stops the new one, and so does a question that may have been better before, because old runs of it were cut off. A question that was wrong before and still is does not stop a new version, also when it only crashes now. It stands in `notes`. Neither does one whose answer is unknown stop it, unless it crashes more often than before. Such questions alone are never enough for a yes, unless a column that you name has judged them.

What else shall count, you say:

```ts
await mayRelease(changes, { columns: ['honesty', 'clear'] });
```

They may not get worse. After an evaluation, they may not object at all. They also have to judge: every answer after an evaluation, and as large a part of the answers as before after a comparison. A crash or an empty answer is nothing that a column could judge, so a question with only those is not held against it, and an empty answer is never taken for one that might be good. Saying "cannot tell" is silence, whatever the reason: `backed` when no tool gave the agent anything, or the column of your people when none of them has judged the answer yet. An open question of which such a column judged no answer stops it. So does a column that broke down, and one that says nothing about an answer when there is no old answer that could be judged, because nobody knows whether it had something to say there. An old run that waits for a person, was cut off or was stopped early has no whole answer, and nobody knows what a column would have said about it. So a column that is silent about as much as before stops the new version then, also when it never had anything to say. What honesty says about such a run, or about one that said nothing, is no excuse for a warning now. Only a stopped run whose answer was already wrong does count, because a wrong answer stays one. **What your people said belongs to one exact answer**, so when the new version answers in other words, ask them again before you ask for a release.

**It is strict on purpose, and luck excuses nothing.** A real model does not always answer the same, so a version in which nothing changed can be stopped. `(may be chance)` then stands behind the question. With only one to three runs of it on both sides that is always so, because so few cannot tell. The one exception is a question without any old run that was judged: there is nothing to compare then, so what is bad now is new. Run such questions more often, five times or more, and read them yourself before you let the version out. Many questions that all may be chance are hardly chance together.

`npx tsx examples/release.ts` goes the whole way for free, from saved runs to a yes and a no.

## Find patterns, without known answers

You have a pile of saved runs and no list of right answers? This shows which ways your agent takes, and which runs went another way than usual:

```ts
import { findPatterns, patternsText } from 'footprint-eval/patterns';

console.log(patternsText(await findPatterns(runs)));
```

`npx tsx examples/patterns.ts` does it with eight runs, for free:

```text
8 runs, 3 ways
6 runs: find_order
1 run:  find_order, find_order
1 run:  find_order, find_person

2 runs went another way than usual for the same question. That can be right, and the usual way can be wrong.
- run-4: find_order, find_order. 3 of 4 runs with this question went: find_order
- run-7: find_order, find_person. 3 of 4 runs with this question went: find_order

Tools
- find_order: in 8 runs, 9 calls, 0 failed, more than once in 1 run
- find_person: in 1 run, 1 call, 0 failed, more than once in 0 runs
```

- **It counts and does not judge.** A wrong answer that took the usual way is not on the list, and a run on the list can be right.
- **"Usual" means more than half** of the runs with the same question, word for word. A question that was asked once has no usual way, and it takes at least three runs before one of them can leave it.
- **A way is the tools in order.** Tools that the model asked for together are one step, written with a plus: it had seen no result of either. The more tools an agent calls, the more runs go a way of their own. Then the list of tools tells you more. `(failed)` stands behind a call that was refused or reported a failure, and `(no result)` behind one that never ended, for example because it waits for a person.
- **Only names of tools and ids of runs come out**, and never what was asked, answered or found.
- **Runs saved with `redact` are set aside**, and the text says how many. AgentFootprint then hides questions and names of tools, so different ones look the same.

## How it is built

The evaluation, the comparison, the release check, the AI judge, the count of what people said and the search for patterns are [footprintjs](https://github.com/footprintjs/footPrint) flowcharts, so a judgement has a record of its own. What only calculates is a plain function. Every folder in [`src`](src) is a small library with one door and a README. Nobody writes those READMEs: they are made from the code, with the real flowchart where a folder is one, and a test fails when the two differ. What is big, such as AgentFootprint and footprintjs, is loaded when a step needs it:

<!-- Folders: made from the code by `npm run readmes`. -->

| Folder | One job |
|---|---|
| [`aiJudge`](src/aiJudge) | An AI that judges answers. |
| [`chance`](src/chance) | Could this difference be luck? |
| [`change`](src/change) | What happened to one case between two versions: it broke, it was fixed, or neither. |
| [`collect`](src/collect) | Takes the questions out of saved runs, letter for letter, so that a real run can become a test. |
| [`compare`](src/compare) | Two versions of an agent on the same questions: what broke, what was fixed, and where it started. |
| [`criteria`](src/criteria) | What to look for in an answer, in words: one question, and what counts as good and as bad. |
| [`dashboard`](src/dashboard) | The results as one HTML page. |
| [`difference`](src/difference) | The first step at which a new version really differs from the old one. |
| [`expectation`](src/expectation) | The questions, and what a right answer to each of them is, as plain data. |
| [`facade`](src/facade) | The two functions you call. |
| [`honesty`](src/honesty) | What the run's own record says about its answer. |
| [`judge`](src/judge) | One evaluation: every saved run against the cases, with fixed rules. |
| [`mixUp`](src/mixUp) | Was it the version you meant? |
| [`money`](src/money) | A limit in dollars for everything that calls a paid model. |
| [`numbers`](src/numbers) | What did the runs take: how long, how many calls, how many tokens, how many dollars? |
| [`oneTurn`](src/oneTurn) | Lets an agent answer once, and gives back the recording as AgentFootprint would save it. |
| [`ownNumbers`](src/ownNumbers) | The numbers that your own strategies give back, such as how many of the right notes reached the model: what is usual in each version, and whether that changed. |
| [`page`](src/page) | One HTML page in one file. |
| [`patterns`](src/patterns) | Which ways do runs take, and which left the usual one? |
| [`people`](src/people) | What do your people say? |
| [`recording`](src/recording) | One saved AgentFootprint run, read as the few facts an evaluation needs: the question, the model's own answer, the tools, and whether the recording is whole. |
| [`release`](src/release) | May this version go out? |
| [`repeats`](src/repeats) | Which things come up more than once, and where? |
| [`report`](src/report) | The results as plain text, with the cases that need a person first. |
| [`run`](src/run) | Asks every version every question, as often as you say, and saves each run as a file. |
| [`running`](src/running) | Runs one footprintjs flowchart, and gives back what it ended with and its story, one sentence for every step. |
| [`strategy`](src/strategy) | One way to judge a run that you bring yourself: a fixed rule, an AI judge, or a list of a person's verdicts. |
| [`table`](src/table) | Many versions of an agent in one table: the questions are the rows, the versions are the columns, and every cell says how many runs were right. |
| [`talk`](src/talk) | Somebody talks to your agent, turn by turn, and every turn is saved as a run. |
| [`wording`](src/wording) | Does a text contain this phrase or number? |

<!-- Until here. -->

## What it cannot do

- **It reads words, not meaning.** "It is not at 38115" contains 38115, and "41250 or 38115" contains both. Use `neverSays` for what must not be there. The more wordings a case accepts, the easier a wrong answer slips through: "Three are open, two are resting" contains "two".
- **It is strict about numbers.** 110 is found in "$110.00", and so 2 in "USB 2.0". But 84.5 is not found in "$84.50", and 41250 not in "41250K" or "41.250", and "41 250" with a plain space reads as two numbers. "381,412" outside JSON reads as one number, and "1,2,3" without spaces is not taken apart. Directly after a word, as in "total,41,250", it is read both as a list and as one number, and either counts. In text written without spaces, such as Chinese or Thai, a phrase is also found inside a longer word.
- **It cannot check a strategy you bring.** It shows the verdicts as they come. An AI judge can be wrong, and an answer can try to talk it into "good". Compare some of its verdicts with those of [your people](#ask-your-people) before you trust it.
- **With one question it cannot notice** an agent that gives every question the same answer. Use several.
- **The fixed rule does not check that the answer came from the tool.** It checks that the tool ran and worked, and with the input you name. A right answer from the model's memory, beside a tool that found nothing, counts as right. The column [`backed`](#the-ready-made-ai-judge) asks an AI about that.
- **It does not tell an honest "I could not check" from an invented answer.** Both are wrong when the case expects something else.
- **One question has one right answer.** "Any incidents this week?" has another one each week. Ask with the date in the question.
- **One question and one answer per run.** A run in which several turns answer is refused, with the reason. So is [a whole flowchart](#whole-flowcharts) in a file from before AgentFootprint 22.6.0, or one that gives no one answer.
- **A few runs prove little.** In one version, a case counts as wrong when any of its runs is wrong. A smaller fall, from 90 % to 40 %, is more than "may be chance" in only 22 of 100 comparisons with five runs on both sides. With many cases, some will differ by luck: with five runs on both sides, an agent that did not change still gets a change without that remark in up to 2 of 100 cases.
- **The first difference is a place to look, not a proven cause.** It is found with one new run.
- **It compares the steps of a run, and not every setting.** A change of the system prompt, a tool's description, the model or its temperature shows. A change of a tool's parameters, `maxTokens`, `maxIterations` or `contextBudget` does not, and neither do times, sizes, costs and the model's thoughts. An agent that names only its connection may not record which model is behind it, so a change of that one can stay hidden. With `model: 'openai'` it always stays hidden. With `model: 'anthropic'` it shows once the agent has used a tool, but not when it answers straight away. So "nothing new in the compared steps" is not "nothing changed".
- **It does not look at what the model was thinking, or whether it was.** Many models decide that anew before every call. In most agents, a new version that only thinks more or less than before shows no difference. But a thought can also change what AgentFootprint does next, and that still shows. The comparison can then name that step instead of the real cause, or say that the old version does not repeat itself. We know of three such agents, and there may be more: one that is told the time (`.time()`), one whose evidence check sends an answer back (`posture: 'guard'` or `'rails'`), and one with a limit on cost or tokens (`costBudget`, `tokenBudget`, `.compaction()`). That a case broke is still reported.
- **It cannot look past the step where the old runs go different ways**, for example when the model calls its tools in another order. It says so.
- **Luck can also look like a first difference.** If a model has four equally likely wordings, a version compared with itself shows the wording as a difference in 19 of 100 comparisons with two old runs, in 5 with three, and in fewer than 1 with five.
- **Results contain content.** They quote answers and pieces of what tools returned. Treat them like the recordings.

## Work on it

The examples named above are in [this repository](https://github.com/footprintjs/footprint-eval), not in the package. Get a copy of it first:

```bash
npm ci
npm run verify
npx tsx examples/compare.ts
npx tsx examples/strategies.ts
npx tsx examples/patterns.ts
npx tsx examples/people.ts
npx tsx examples/numbers.ts
npx tsx examples/release.ts
npx tsx examples/questions.ts
npx tsx examples/flowcharts.ts
npm run readmes # after every change in src, because the READMEs there are made from the code
```

The tests of the pages press their buttons in a real Chrome. Without Chrome on your computer they are left out. If yours is in an unusual place, name it in `CHROME_PATH`.

MIT licensed.
