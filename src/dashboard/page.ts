import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

import { dataOf, type Version } from './data.js';

/** `npm run build` puts both files there. The way is the same from `src/dashboard` and from `dist/dashboard`. */
const built = (name: string): string => readFileSync(new URL(`../../dist/dashboard/${name}`, import.meta.url), 'utf8');

const escaped = (text: string): string => text.replace(/[&<>"]/g, (char) => `&#${String(char.codePointAt(0))};`);
/** Inside a script tag, a text such as `</script>` in an answer must not end the tag. */
const inScript = (data: unknown): string => JSON.stringify(data).replaceAll('<', '\\u003c');
/** The page loads nothing and sends nothing away. This tells the browser to refuse both, and to run only this one program. */
const policyFor = (program: string): string =>
  `default-src 'none'; script-src 'sha256-${createHash('sha256').update(program).digest('base64')}'; style-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'`;

/**
 * Your evaluations as one HTML page. Write it to a file and open it: it needs no server, no network and nothing installed.
 * It holds the questions, the answers and every reason, so treat it like the recordings.
 */
export function dashboardPage(input: { readonly title?: string; readonly versions: readonly Version[] }): string {
  const [data, program] = [dataOf(input), built('app.js')];
  return [
    '<!DOCTYPE html>',
    '<html lang="en"><head><meta charset="utf-8">',
    `<meta http-equiv="Content-Security-Policy" content="${policyFor(program)}">`,
    `<meta name="viewport" content="width=device-width, initial-scale=1"><title>${escaped(data.title)}</title>`,
    `<style>${built('app.css')}</style></head><body><div id="app"></div>`,
    `<script type="application/json" id="data">${inScript(data)}</script>`,
    `<script>${program}</script></body></html>`,
  ].join('\n');
}
