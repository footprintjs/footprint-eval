import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

/** `npm run build` puts the programs there. The way is the same from `src/page` and from `dist/page`. */
const built = (name: string): string => readFileSync(new URL(`../../dist/${name}`, import.meta.url), 'utf8');

const escaped = (text: string): string => text.replace(/[&<>"]/g, (char) => `&#${String(char.codePointAt(0))};`);
/** Inside a script tag, a text such as `</script>` in an answer must not end the tag. */
const inScript = (data: unknown): string => JSON.stringify(data).replaceAll('<', '\\u003c');
/** The page loads nothing and sends nothing away. This tells the browser to refuse both, and to run only this one program. */
const policyFor = (program: string): string =>
  `default-src 'none'; script-src 'sha256-${createHash('sha256').update(program).digest('base64')}'; style-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'`;

/** Puts a program that was built, such as `dashboard/app`, and its data into one page. `without` is what a reader sees where no program runs, as in the preview of a mail. */
export function htmlPage({ title, program: name, data, without = '' }: { readonly title: string; readonly program: string; readonly data: unknown; readonly without?: string }): string {
  const program = built(`${name}.js`);
  return [
    '<!DOCTYPE html>',
    '<html lang="en"><head><meta charset="utf-8">',
    `<meta http-equiv="Content-Security-Policy" content="${policyFor(program)}">`,
    `<meta name="viewport" content="width=device-width, initial-scale=1"><title>${escaped(title)}</title>`,
    `<style>${built(`${name}.css`)}</style></head><body><div id="app">${escaped(without)}</div>`,
    `<script type="application/json" id="data">${inScript(data)}</script>`,
    `<script>${program}</script></body></html>`,
  ].join('\n');
}
