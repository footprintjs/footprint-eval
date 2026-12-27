/** Chinese, Japanese and Korean signs and pictures take about twice the room of a letter. */
const isWide = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Extended_Pictographic}\uff00-\uff60]/u;
/** Signs as a reader counts them, so that a picture made of several parts is never cut in half. */
const signsOf = (text: string): readonly string[] => [...new Intl.Segmenter().segment(text)].map(({ segment }) => segment);
const roomOf = (sign: string): number => (isWide.test(sign) ? 2 : 1);

/** How much room a text takes, counted in letters. */
export const lettersOf = (text: string): number => signsOf(text).reduce((sum, sign) => sum + roomOf(sign), 0);

/** As many signs from the beginning as fit. */
function fitting(signs: readonly string[], letters: number): readonly string[] {
  let left = letters;
  const end = signs.findIndex((sign) => (left -= roomOf(sign)) < 0);
  return end < 0 ? signs : signs.slice(0, end);
}

/** Leaves out the middle, because questions of one kind often begin alike and differ near the end. */
export function cut(text: string, letters: number): string {
  if (lettersOf(text) <= letters) return text;
  const signs = signsOf(text);
  const tail = Math.floor((letters - 1) * 0.55);
  const [start, end] = [fitting(signs, Math.max(letters - 1 - tail, 1)), fitting([...signs].reverse(), tail)];
  return `${start.join('').trimEnd()}…${[...end].reverse().join('').trimStart()}`;
}
