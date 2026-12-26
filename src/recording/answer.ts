/** What AgentFootprint puts between the model's text and its own notes, such as "Not sure — a call failed." */
const NOTES = '\n\n---\n\n';

export interface FinalText {
  /** The model's own words, without the notes. May be empty. Absent when there is no final text, or no telling which part is the model's. */
  readonly answer?: string;
  /** False when a final text exists, but the model's part of it cannot be told from the rest. */
  readonly ownWords: boolean;
}

/**
 * Takes the model's words out of the text the person got. The recording keeps both, so nothing is guessed:
 * the notes are about the answer, and judging them as part of it would let the honesty check change a result.
 */
export function finalText(delivered: string | undefined, model: string | undefined): FinalText {
  if (delivered === undefined) return { ownWords: true };
  if (model === undefined) return { ownWords: false };
  const answer = model.trimEnd();
  const isWhole = delivered.trimEnd() === answer;
  const hasNotes = answer === '' || delivered.startsWith(answer + NOTES);
  return isWhole || hasNotes ? { answer, ownWords: true } : { ownWords: false };
}
