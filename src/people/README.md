<!-- Made from the code by `npm run readmes`. Change the code, and not this file. -->

# people

What do your people say? One page asks them to judge answers, and one asks them for questions out of their own work. It has a door of its own, `footprint-eval/people`, and is loaded only when it is asked.

You send a page as a file. They open it by double-click, and send a small file back. Nothing needs a server, a login or an AI. A page never shows what an AI or another person said.

A verdict belongs to one exact answer, judged by exact words. When one of them changes, it no longer counts. Nothing that a person says changes what is right.

Uses [`criteria`](../criteria), [`judge`](../judge), [`page`](../page), [`recording`](../recording), [`report`](../report), [`running`](../running), [`strategy`](../strategy). Used by [`dashboard`](../dashboard).

## Its steps

### What do people say?

```mermaid
flowchart TD
step_newest["Take the newest file of everybody"]
step_newest --> step_gather
step_gather["Put together what people said about every answer"]
step_gather --> step_settle
step_settle["Settle every answer"]
```

What every step does:

- **Take the newest file of everybody**: A page saves everything in it each time, so the same file twice counts once.
- **Put together what people said about every answer**: Only the very same answer, judged by the very same words, belongs together.
- **Settle every answer**: More than half decides. Without that, nobody can tell. "Not my subject" is no verdict.

## What it offers

- **`helpful`** ([../criteria/ready.ts](../criteria/ready.ts)): Ready column: does the person get what they asked for, or a plain word that it cannot be had?
- **`tone`** ([../criteria/ready.ts](../criteria/ready.ts)): Ready column: is the answer polite, calm and to the point?
- **`agreement`** ([agreement.ts](agreement.ts)): How often does an AI judge, or any other column, agree with your people?
- **`agreementLine`** ([agreementText.ts](agreementText.ts)): How often one column says the same as your people, in one line.
- **`agreementText`** ([agreementText.ts](agreementText.ts)): How often each column agrees with your people, as plain text, with every answer about which they say the opposite.
- **`InvalidPeopleError`** ([error.ts](error.ts)): A page was asked for wrongly, or a file that came back cannot be used.
- **`askPeople`** ([judgePage.ts](judgePage.ts)): A page that asks people to judge the answers of saved runs, by the words you give.
- **`peopleSaid`** ([peopleSaid.ts](peopleSaid.ts)): Reads the files that came back from `askPeople`, and gives you what your people said, for the `strategies` of `evaluate` and `compareVersions`.
- **`askForQuestions`** ([questionPage.ts](questionPage.ts)): A page that asks people for questions out of their own work, and for the right answers.
- **`questionsFrom`** ([questionsFrom.ts](questionsFrom.ts)): Reads the files that came back from `askForQuestions`.

Types: [`JudgeColumn`](../criteria/types.ts), [`Agreement`](agreement.ts), [`Apart`](agreement.ts), [`Compared`](agreement.ts), [`People`](peopleSaid.ts), [`Proposal`](questionsFrom.ts)

## What works inside

- **`JudgePage`** ([app/JudgePage.tsx](app/JudgePage.tsx)): The rules and the name first, then one answer at a time, then the end.
- **`NameField`** ([app/NameField.tsx](app/NameField.tsx)): The person's name, and the button that begins.
- **`OneAnswer`** ([app/OneAnswer.tsx](app/OneAnswer.tsx)): One answer with its question, and three buttons for everything that is asked about it.
- **`QuestionForm`** ([app/QuestionForm.tsx](app/QuestionForm.tsx)): One question, its right answer, and the words that must be in it.
- **`QuestionPage`** ([app/QuestionPage.tsx](app/QuestionPage.tsx)): The name first, then a form for one question at a time, and the list of those that are there.
- **`Rules`** ([app/Rules.tsx](app/Rules.tsx)): What to look for, in the words that an AI judge gets too.
- **`SaveButton`** ([app/SaveButton.tsx](app/SaveButton.tsx)): Saves everything as one file, and says what to do with it.
- **`download`** ([app/download.ts](app/download.ts)): Puts a file into the person's downloads.
- **[app/judge.tsx](app/judge.tsx)**: The page for verdicts.
- **`useMe`** ([app/me.ts](app/me.ts)): Who presses the buttons, the same person on every page that this browser opens.
- **`useShelf`** ([app/me.ts](app/me.ts)): What lies on a shelf, always as it is now.
- **[app/questions.tsx](app/questions.tsx)**: The page for questions.
- **`openShelves`** ([app/shelf.ts](app/shelf.ts)): All shelves of this page.
- **`cardsOf`** ([cards.ts](cards.ts)): The answers a person can judge: from whole runs that ended with one, in the model's own words.
- **`settleChart`** ([chart.ts](chart.ts)): From the files that came back to one verdict for every answer, step by step.
- **`press`** ([clicks.ts](clicks.ts)): One press of a button.
- **`passOver`** ([clicks.ts](clicks.ts)): Not the person's subject: that goes for everything still open about this answer, and what was judged stays.
- **`openIn`** ([clicks.ts](clicks.ts)): The places of the answers about which something is still open.
- **`itemsOf`** ([clicks.ts](clicks.ts)): Every press on this page, as it goes into the file.
- **`fileOf`** ([clicks.ts](clicks.ts)): The file that a person sends back.
- **`nameFor`** ([clicks.ts](clicks.ts)): What to call the file, such as `verdicts-ana-2026-12-28-14-05-09.json`.
- **`noDraft`** ([draft.ts](draft.ts)): An empty form.
- **`isBlank`** ([draft.ts](draft.ts)): Has nobody typed anything yet?
- **`draftOf`** ([draft.ts](draft.ts)): A question back in the form, to be changed.
- **`typed`** ([draft.ts](draft.ts)): What was typed into a field.
- **`askedIn`** ([draft.ts](draft.ts)): The question that the form holds, or what is missing in it.
- **`without`** ([draft.ts](draft.ts)): The list without this question.
- **`putIn`** ([draft.ts](draft.ts)): The list with this question on it, in place of the old one.
- **`elsewhere`** ([elsewhere.ts](elsewhere.ts)): An old verdict never counts for a new answer or for new words.
- **`FORMAT`** ([file.ts](file.ts)): Stands at the top of every file that a page saves.
- **`allSaid`** ([file.ts](file.ts)): All of them, in the order of the buttons.
- **`calledAs`** ([file.ts](file.ts)): Two names that differ only in capitals or in spaces around them are the same name.
- **`placeOf`** ([file.ts](file.ts)): What a verdict belongs to: one answer, judged by some words.
- **`openIt`** ([judgePage.ts](judgePage.ts)): What a reader sees where the page cannot work, as in the preview of a mail.
- **`markOf`** ([marks.ts](marks.ts)): Stands for some texts.
- **`wordsOf`** ([marks.ts](marks.ts)): Stands for the words of a column.
- **`marksOf`** ([marks.ts](marks.ts)): Marks for one question and its answer.
- **`byPeople`** ([peopleSaid.ts](peopleSaid.ts)): The column of your people stands beside the one of an AI judge, so it needs a name of its own.
- **`areJudged`** ([returned.ts](returned.ts)): Can these be the presses on one page?
- **`areAsked`** ([returned.ts](returned.ts)): Can these be questions that a person wrote?
- **`readReturned`** ([returned.ts](returned.ts)): Reads files that came back.
- **`newestOf`** ([returned.ts](returned.ts)): Keeps the newest file that a person saved from a page, oldest first.
- **`peopleOf`** ([settle.ts](settle.ts)): `1 person`, `2 people`.
- **`settle`** ([settle.ts](settle.ts)): Many people, one verdict.

Types: [`Shelf`](app/shelf.ts), [`ShelfFor`](app/shelf.ts), [`Card`](cards.ts), [`Voice`](chart.ts), [`Settled`](chart.ts), [`Heard`](chart.ts), [`Clicks`](clicks.ts), [`Draft`](draft.ts), [`Elsewhere`](elsewhere.ts), [`Around`](elsewhere.ts), [`Said`](file.ts), [`Judged`](file.ts), [`Asked`](file.ts), [`Person`](file.ts), [`Returned`](file.ts), [`JudgeData`](judgePage.ts), [`QuestionData`](questionPage.ts), [`Count`](settle.ts)
