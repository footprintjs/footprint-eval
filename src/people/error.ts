/** A page was asked for wrongly, or a file that came back cannot be used. The message says which one and why. */
export class InvalidPeopleError extends Error {
  override readonly name = 'InvalidPeopleError';
}
