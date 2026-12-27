/**
 * The results as one HTML page. It has a door of its own, `footprint-eval/dashboard`, so the rest of the library knows nothing about it.
 *
 * The folder `app` is the page itself, which runs in the browser. Its verdict map is made with the building blocks of [vizfootprint](https://github.com/footprintjs/vizfootprint). `npm run build` puts it into two files together with React and vizfootprint, so that nobody has to install those. Their licenses stand at the top of that file. The page loads nothing and sends nothing away, and it tells the browser to refuse both.
 */
export type { Version } from './data.js';
export { dashboardPage } from './page.js';
export { serveDashboard, type Board } from './serve.js';
