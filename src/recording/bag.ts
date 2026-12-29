/** Something with named parts, of which nothing is known yet. */
export type Bag = Readonly<Record<string, unknown>>;
/** Does it have named parts? A list has none. */
export const isBag = (value: unknown): value is Bag => typeof value === 'object' && value !== null && !Array.isArray(value);
/** The same thing when it has parts, and otherwise something without any. */
export const bag = (value: unknown): Bag => (isBag(value) ? value : {});
