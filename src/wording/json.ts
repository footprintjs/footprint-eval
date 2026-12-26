/** Real data is never nested deeper. Without a limit, an answer of 50,000 brackets would keep the check busy for ten seconds. */
const deepest = 100;

/** Every stretch from an opening bracket to its own closing one, as [from, to), the outer ones first. */
function bracketed(text: string): readonly (readonly [number, number])[] {
  const token = /"(?:[^"\\\n]|\\.)*"|[[\]{}]/g;
  const open: number[] = [];
  const found: [number, number][] = [];
  for (let hit = token.exec(text); hit; hit = token.exec(text)) {
    const [part] = hit;
    if (part.startsWith('"')) {
      // Outside brackets a quotation mark is only punctuation, and must not swallow a bracket.
      if (open.length === 0) token.lastIndex = hit.index + 1;
    } else if (part === '[' || part === '{') open.push(hit.index);
    else {
      const at = open.pop();
      if (at !== undefined && open.length < deepest) found.push([at, hit.index + 1]);
    }
  }
  return found.sort(([one], [other]) => one - other);
}

function isJson(text: string): boolean {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}

/** JSON with its texts decoded and a space after each comma, so that the comma in `[5,120]` is not read as the one in 5,120. */
const spaced = (json: string): string => json.replace(/"(?:[^"\\]|\\.)*"|,/g, (part) => (part === ',' ? ', ' : `"${String(JSON.parse(part))}"`));

/**
 * Lays out every piece of JSON in a text: the whole answer, a code fence, or a list inside a sentence.
 * Every value stays, even under a name used twice: nothing a person could read may escape a check.
 */
export function laidOut(text: string): string {
  let out = '';
  let done = 0;
  for (const [from, to] of bracketed(text)) {
    if (from < done || !isJson(text.slice(from, to))) continue;
    out += text.slice(done, from) + spaced(text.slice(from, to));
    done = to;
  }
  return out + text.slice(done);
}
