const isPlain = (name: string): boolean => /^[\p{L}\p{M}\p{N}_$:/-]+$/u.test(name);

/** A name out of a file, for example of a tool. Quoted unless it is plain, so that it cannot be taken for something this library says. */
export const named = (name: string): string => (name.split('.').every(isPlain) ? name : JSON.stringify(name));

/** The path of a key. A key with a dot, a bracket or a space in it is quoted, so that a path can be read in one way only. */
export const keyIn = (at: string, key: string): string => (!isPlain(key) ? `${at}[${JSON.stringify(key)}]` : at === '' ? key : `${at}.${key}`);
