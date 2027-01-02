<!-- Made from the code by `npm run readmes`. Change the code, and not this file. -->

# recording

One saved AgentFootprint run, read as the few facts an evaluation needs: the question, the model's own answer, the tools, and whether the recording is whole.

AgentFootprint adds its honesty line below the answer. It is taken off again, with the model's text that the recording keeps. A tool that was refused, never started or reported a failure did not work.

A file it cannot judge is named with its reason, never skipped in silence. Each run is one agent or one whole flowchart answering one question. Of a flowchart only the answer that went out in the end counts, and every step inside it says whose it is. A file may also hold a whole conversation: then its last question is judged. What was asked before in the same conversation comes from the file itself, or from the other files of that conversation, by the numbers of their turns. Never by the order or the names of the files. Where those numbers cannot be trusted, what was asked before is not known.

Uses no other folder. Used by [`aiJudge`](../aiJudge), [`collect`](../collect), [`compare`](../compare), [`facade`](../facade), [`judge`](../judge), [`mixUp`](../mixUp), [`numbers`](../numbers), [`patterns`](../patterns), [`people`](../people), [`run`](../run), [`strategy`](../strategy), [`table`](../table), [`talk`](../talk).

## What it offers

- **`inOrder`** ([places.ts](places.ts)): The events in an order that is the same in every run.
- **`placesIn`** ([places.ts](places.ts)): Tells for every event whose it is.
- **`workersIn`** ([workers.ts](workers.ts)): Every agent in a run.
- **`readAll`** ([readAll.ts](readAll.ts)): Reads every file it can and names every file it cannot.
- **`bag`** ([bag.ts](bag.ts)): The same thing when it has parts, and otherwise something without any.
- **`isBag`** ([bag.ts](bag.ts)): Does it have named parts?
- **`stepsIn`** ([drawing.ts](drawing.ts)): All steps in the drawing of a flowchart that AgentFootprint saves with a run, in its order.
- **`hidesQuestion`** ([hidden.ts](hidden.ts)): Was a part of the question hidden when the run was saved?
- **`isHidden`** ([hidden.ts](hidden.ts)): Were the contents of this run hidden when it was saved?
- **`stepsOf`** ([steps.ts](steps.ts)): Every call of a model and of a tool, in the order in which they started.
- **`isCount`** ([tokens.ts](tokens.ts)): A whole number of something, or a time: never below 0.
- **`toolCalls`** ([tools.ts](tools.ts)): Every call of a tool that started, in order.
- **`workedCalls`** ([tools.ts](tools.ts)): Every call of a tool that worked, in the order in which they ended.
- **`earlierCalls`** ([history.ts](history.ts)): What the tools returned in the turns before this one, as far as they worked.
- **`FORMAT`** ([read.ts](read.ts)): The marker `persistRecording` writes.
- **`readRecording`** ([read.ts](read.ts)): One parsed file from `persistRecording`, read as the facts an evaluation needs, or the reason it cannot be.
- **`recordingsIn`** ([talkFile.ts](talkFile.ts)): The saved recordings in a file: one, or one for every turn of a conversation.
- **`TALK_FORMAT`** ([talkFile.ts](talkFile.ts)): The mark of a file that holds a whole conversation.

Types: [`Place`](places.ts), [`PlacedEvent`](places.ts), [`Worker`](workers.ts), [`Bag`](bag.ts), [`DrawnStep`](drawing.ts), [`ModelStep`](steps.ts), [`Step`](steps.ts), [`ToolStep`](steps.ts), [`Tokens`](tokens.ts), [`ToolCall`](tools.ts), [`WorkedCall`](tools.ts), [`TalkFile`](talkFile.ts), [`Earlier`](types.ts), [`Flowchart`](types.ts), [`ModelAt`](types.ts), [`RecordedEvent`](types.ts), [`Recording`](types.ts), [`Refused`](types.ts), [`RefusedWhy`](types.ts), [`SavedRun`](types.ts)

## What works inside

- **`readAgent`** ([agent.ts](agent.ts)): What one agent was asked and what it answered, or the reason why that cannot be judged.
- **`finalText`** ([answer.ts](answer.ts)): Takes the model's words out of the text the person got.
- **`isAsked`** ([asked.ts](asked.ts)): Is this a question of the person?
- **`isGap`** ([asked.ts](asked.ts)): Does this message stand where others were taken out of a long conversation?
- **`withBefore`** ([before.ts](before.ts)): Finds out for every run what was asked before it.
- **`turnsIn`** ([history.ts](history.ts)): Every message the agent had when the run ended, one list for every question of the person.
- **`saidIn`** ([history.ts](history.ts)): What was asked in one turn, and what the agent said last.
- **`callOf`** ([notes.ts](notes.ts)): Which call of a tool this is about.
- **`callsWithNote`** ([notes.ts](notes.ts)): The calls below whose result the model read a note with facts from AgentFootprint, such as a part of the input that it had filled in.
- **`outcomeEvent`** ([outcome.ts](outcome.ts)): What AgentFootprint writes down once at the end of a run that is no agent.
- **`noOutcome`** ([outcome.ts](outcome.ts)): Older files do not have it.
- **`flowchartIn`** ([outcome.ts](outcome.ts)): Which flowchart ran, as the last event says it.
- **`readOutcome`** ([outcome.ts](outcome.ts)): What a whole flowchart was asked and what it answered in the end, or the reason why that cannot be judged.
- **`remembersMore`** ([remembers.ts](remembers.ts)): Does an agent inside a whole flowchart remember more turns than this run has?
- **`readTalk`** ([talkFile.ts](talkFile.ts)): Reads a whole conversation as the run of its last question.
- **`tokensOf`** ([tokens.ts](tokens.ts)): Reads what was counted.
- **`toolsThatWorked`** ([tools.ts](tools.ts)): The names of the tools that worked, each once.
- **`turnOf`** ([turn.ts](turn.ts)): Nothing when the file does not say it.
- **`didWork`** ([worked.ts](worked.ts)): A tool that was refused, never started, threw, or reported a failure did not work, whatever text it left behind.

Types: [`FinalText`](answer.ts), [`Turn`](turn.ts), [`ToolEvent`](worked.ts)
