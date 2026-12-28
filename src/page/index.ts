/**
 * One HTML page in one file. It holds its own program, its look and its data, so it opens by double-click, without a server and without internet.
 *
 * It loads nothing and sends nothing away, and it tells the browser to refuse both. The programs are made by `npm run build`, with everything they need inside, so nobody has to install that.
 */
export { htmlPage } from './htmlPage.js';
