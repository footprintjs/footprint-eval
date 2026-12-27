import type { Opinion } from '../strategy/index.js';

/** The first look that asks something. It has to end its turn one way or the other, because others may wait for it. */
export interface Turn {
  readonly end: (opinion: Opinion | undefined) => void;
  readonly fail: (error: unknown) => void;
}

export interface Turns {
  /** What the look that is asking the same right now will get. Absent when nobody is asking it. */
  readonly ahead: (name: string) => Promise<Opinion | undefined> | undefined;
  readonly begin: (name: string) => Turn;
}

/** The same question while its first call is still out waits for that one, instead of paying twice. */
export function takeTurns(): Turns {
  const out = new Map<string, Promise<Opinion | undefined>>();
  return {
    ahead: (name) => out.get(name),
    begin: (name) => {
      let [end, fail]: [Turn['end'], Turn['fail']] = [() => undefined, () => undefined];
      const opinion = new Promise<Opinion | undefined>((resolve, reject) => { [end, fail] = [resolve, reject]; });
      // Often nobody waits, and an error that nobody hears would stop the whole program.
      opinion.catch(() => undefined);
      out.set(name, opinion);
      return { end: (one) => { out.delete(name); end(one); }, fail: (error) => { out.delete(name); fail(error); } };
    },
  };
}
