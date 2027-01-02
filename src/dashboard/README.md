<!-- Made from the code by `npm run readmes`. Change the code, and not this file. -->

# dashboard

The results as one HTML page. It has a door of its own, `footprint-eval/dashboard`, so the rest of the library knows nothing about it.

The folder `app` is the page itself, which runs in the browser. Its verdict map is made with the building blocks of [vizfootprint](https://github.com/footprintjs/vizfootprint). `npm run build` puts it into two files together with React and vizfootprint, so that nobody has to install those. Their licenses stand at the top of that file. The page loads nothing and sends nothing away, and it tells the browser to refuse both.

Uses [`change`](../change), [`judge`](../judge), [`mixUp`](../mixUp), [`numbers`](../numbers), [`page`](../page), [`people`](../people), [`report`](../report), [`strategy`](../strategy).

## What it offers

- **`dashboardPage`** ([page.ts](page.ts)): Your evaluations as one HTML page.
- **`serveDashboard`** ([serve.ts](serve.ts)): Shows your evaluations at an address that only this computer can open.

Types: [`Version`](data.ts), [`Board`](serve.ts)

## What works inside

- **`Choice`** ([app/Choice.tsx](app/Choice.tsx)): A row of buttons of which one is pressed.
- **`Drawing`** ([app/Drawing.tsx](app/Drawing.tsx)): The map at a known width.
- **`Heads`** ([app/Heads.tsx](app/Heads.tsx)): What stands above the tiles: the name of every column, a bar for every version, and the name of the version.
- **`Numbers`** ([app/Numbers.tsx](app/Numbers.tsx)): What every version took.
- **`OneCase`** ([app/OneCase.tsx](app/OneCase.tsx)): One question in one version: every answer, and what every column says about it.
- **`Report`** ([app/Report.tsx](app/Report.tsx)): The page: the map, the answer behind the open tile, and the same in words.
- **`Row`** ([app/Row.tsx](app/Row.tsx)): One question and its tiles.
- **`Steps`** ([app/Steps.tsx](app/Steps.tsx)): What one run did, in order: every call of the model and of a tool, with what it was asked for and how long it took.
- **`Table`** ([app/Table.tsx](app/Table.tsx)): One version in words, to sort and to read aloud.
- **`VerdictMap`** ([app/VerdictMap.tsx](app/VerdictMap.tsx)): Our own chart, made with the building blocks of vizfootprint: every question, in every version, in every column.
- **[app/main.tsx](app/main.tsx)**: The page itself.
- **`lettersOf`** ([cut.ts](cut.ts)): How much room a text takes, counted in letters.
- **`cut`** ([cut.ts](cut.ts)): Leaves out the middle, because questions of one kind often begin alike and differ near the end.
- **`dataOf`** ([data.ts](data.ts)): Picks out what the page shows.
- **`gap`** ([layout.ts](layout.ts)): Room between two columns, when each holds more than one version.
- **`barHeight`** ([layout.ts](layout.ts)): Height of the bar that sums up a column.
- **`nameLetters`** ([layout.ts](layout.ts)): Letters of a slanted name.
- **`layoutOf`** ([layout.ts](layout.ts)): Where everything on the verdict map goes, for the room there is.
- **`nextTile`** ([layout.ts](layout.ts)): Where an arrow key leads: to the next tile in that direction, over empty places, or nowhere.
- **`mapOf`** ([map.ts](map.ts)): All questions of all versions, the ones with the most objections first.
- **`numbersIn`** ([numbers.ts](numbers.ts)): One row for every version, or nothing when none was counted.
- **`pageTook`** ([numbers.ts](numbers.ts)): What one run took, or at least what is known of it.
- **`plain`** ([version.ts](version.ts)): Written out as in the text report, because on the page these words share a line with our own sentences.
- **`worseIn`** ([version.ts](version.ts)): The questions that broke since the first version.
- **`versionOf`** ([version.ts](version.ts)): One version as the page shows it, with the questions that need a person first.
- **`signed`** ([words.ts](words.ts)): The column's own word with a sign, so that color is never needed.
- **`worstFirst`** ([words.ts](words.ts)): The verdicts, the one that needs a look first.
- **`worst`** ([words.ts](words.ts)): One case in one column: the worst thing said about any of its runs, and about how many.
- **`percent`** ([words.ts](words.ts)): Whole numbers, but one objection in 300 runs is not 0 %, and 299 are not 100 %.

Types: [`Chosen`](app/Drawing.tsx), [`MapProps`](app/VerdictMap.tsx), [`PageData`](data.ts), [`PageVersion`](data.ts), [`PageRow`](data.ts), [`Layout`](layout.ts), [`Content`](layout.ts), [`Tile`](map.ts), [`Slot`](map.ts), [`MapRow`](map.ts), [`VerdictMap`](map.ts), [`PageNumbers`](numbers.ts), [`PageNumber`](numbers.ts), [`PageTook`](numbers.ts), [`PageStep`](numbers.ts)
