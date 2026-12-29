/** A short name for a question, out of its first words: `how-hot-is-east`. With a number behind it when that name is taken. */
export function nameFor(question: string, taken: ReadonlySet<string>): string {
  const words = question.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? ['question'];
  // By letters, because some letters are stored in two parts.
  let name = [...words[0]!].slice(0, 40).join('');
  for (const word of words.slice(1)) {
    if (name.length + 1 + word.length > 40) break;
    name += `-${word}`;
  }
  let [free, count] = [name, 1];
  while (taken.has(free)) free = `${name}-${String(++count)}`;
  return free;
}
