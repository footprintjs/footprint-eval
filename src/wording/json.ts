/** Real data is hardly ever nested deeper. The limit keeps an absurd answer from taking forever, and what lies further in is still read. */
const deepest = 100;

const string = String.raw`"[^"\\\n]*(?:\\.[^"\\\n]*)*"`;

function isJson(text: string): boolean {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * Where the JSON that opens at `from` ends, if it is JSON.
 * It looks at this piece alone, so a stray bracket or quotation mark elsewhere in the text cannot hide it.
 */
function endOf(text: string, from: number): number | undefined {
  const token = new RegExp(String.raw`\s*(?:([[{])|([\]}])|[,:]|${string}|-?\d[\d.eE+\-]*|true|false|null)`, 'y');
  token.lastIndex = from;
  let depth = 0;
  for (let hit = token.exec(text); hit; hit = token.exec(text)) {
    if (hit[1]) depth++;
    if (hit[2]) depth--;
    if (depth > deepest) return undefined;
    if (depth === 0) return isJson(text.slice(from, token.lastIndex)) ? token.lastIndex : undefined;
  }
  return undefined;
}

/**
 * JSON in one spelling: texts decoded, no other spaces than one after each comma, so that the comma in `[5,120]` is not
 * read as the one in 5,120. A text in it may hold JSON again.
 */
const spaced = (json: string): string =>
  json.replace(new RegExp(String.raw`${string}|,|\s+`, 'g'), (part) => (part === ',' ? ', ' : part.startsWith('"') ? `"${laidOut(String(JSON.parse(part)))}"` : ''));

/**
 * Lays out every piece of JSON in a text: the whole answer, a code fence, or a list inside a sentence.
 * Every value stays, even under a name used twice: nothing a person could read may escape a check.
 */
export function laidOut(text: string): string {
  const opening = /[[{]/g;
  let out = '';
  let done = 0;
  for (let hit = opening.exec(text); hit; hit = opening.exec(text)) {
    const to = endOf(text, hit.index);
    if (to === undefined) continue;
    out += text.slice(done, hit.index) + spaced(text.slice(hit.index, to));
    done = opening.lastIndex = to;
  }
  return out + text.slice(done);
}
