/** The wordings that are good enough for one thing an answer must say. */
export const wordings = (wanted: string | readonly string[]): readonly string[] => (typeof wanted === 'string' ? [wanted] : wanted);
