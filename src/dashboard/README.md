# dashboard

Your evaluations as one HTML page. It has a door of its own, `footprint-eval/dashboard`, so the rest of the library knows nothing about it.

`data.ts` picks out what the page shows, `map.ts` turns it into tiles, `layout.ts` gives every tile its place, `cut.ts` shortens long questions, and `words.ts` has the signs and percents. `page.ts` writes the page and `serve.ts` shows it on this computer.

The folder `app` is the page itself, which runs in the browser. Its verdict map is made with the building blocks of [vizfootprint](https://github.com/footprintjs/vizfootprint). `npm run build` puts it into two files together with React and vizfootprint, so that nobody has to install those. Their licenses stand at the top of that file. The page loads nothing and sends nothing away, and it tells the browser to refuse both.
