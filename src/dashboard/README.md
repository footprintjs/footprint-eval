# dashboard

Your evaluations as one HTML page, drawn with [vizfootprint](https://github.com/footprintjs/vizfootprint). It has a door of its own, `footprint-eval/dashboard`, so the rest of the library knows nothing about it.

`data.ts` picks out what the page shows, `words.ts` turns it into signs and bars, and `page.ts` writes the page. The folder `app` is the page itself, which runs in the browser. `npm run build` puts it into two files together with React and vizfootprint, so that nobody has to install those. The page can neither load anything nor send anything away.
