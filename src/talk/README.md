<!-- Made from the code by `npm run readmes`. Change the code, and not this file. -->

# talk

Somebody talks to your agent, turn by turn, and every turn is saved as a run. It has a door of its own, `footprint-eval/talk`, because it runs your agent, and a pretended user calls a model too.

It judges nothing. What comes out are recordings like all others, in which every question knows what was asked before it. It ends after `atMost` turns at the latest, and waits as long as your agent and the person take for each.

Uses [`money`](../money), [`recording`](../recording), [`running`](../running).

## Its steps

### One talk

```mermaid
flowchart LR
step_begin["Begin"]
step_begin --> step_person
step_person["The person speaks"]
step_person --> step_goes_on
step_goes_on["Does the talk go on?"]
step_goes_on --> step_agent
step_agent["The agent answers"]
step_goes_on --> step_stop
step_stop["Stop"]
step_goes_on --> step_person
```

What every step does:

- **Begin**: Nothing has been said yet.
- **The person speaks**: Says something, or ends the talk. After the last turn that is allowed, nobody is asked any more.
- **Does the talk go on?**: It goes on only when the person said something.
- **The agent answers**: In the same conversation. The run is saved like any other.
- **Stop**: Every run is kept, however it ended.

Steps that go back:

- **Does the talk go on?** goes back to **The person speaks**

## What it offers

- **`pretendedUser`** ([pretendedUser.ts](pretendedUser.ts)): A person played by an AI: it wants something, and asks until it has it or gives up.
- **`script`** ([script.ts](script.ts)): A person who always says the same, one after the other, whatever the agent answers.
- **`InvalidTalkError`** ([talk.ts](talk.ts)): A talk was set up wrong.
- **`talk`** ([talk.ts](talk.ts)): Lets a person talk to your agent, turn by turn, and saves every turn as a run.

Types: [`PretendedUser`](pretendedUser.ts), [`PretendedUserSettings`](pretendedUser.ts), [`Ending`](types.ts), [`Next`](types.ts), [`Person`](types.ts), [`Talk`](types.ts), [`TalkingAgent`](types.ts), [`Role`](words.ts)

## What works inside

- **`talkChart`** ([chart.ts](chart.ts)): A talk between a person and an agent, as a flowchart that goes round once for every turn.
- **`recorded`** ([recorded.ts](recorded.ts)): One turn, saved as `persistRecording` would write it.
- **`instructionsOf`** ([words.ts](words.ts)): What the model is told that plays the person.
- **`messageOf`** ([words.ts](words.ts)): Only this leaves the computer besides the instructions: what was said so far.
- **`replyForm`** ([words.ts](words.ts)): The same demand as a form, for the providers that can hold a model to one.
- **`readNext`** ([words.ts](words.ts)): Reads the reply strictly.

Types: [`TalkParts`](chart.ts), [`TalkState`](chart.ts), [`Turn`](recorded.ts)
