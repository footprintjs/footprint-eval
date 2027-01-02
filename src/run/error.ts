/** The runs cannot be made, or cannot go on. The message says why, and what to do. */
export class InvalidRunError extends Error {
  override readonly name = 'InvalidRunError';
}
