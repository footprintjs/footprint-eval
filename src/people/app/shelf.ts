/** Something that this browser keeps between two visits. */
export interface Shelf<Kept> {
  readonly read: () => Kept;
  /** Reads it again first, because the page may be open twice. */
  readonly change: (how: (now: Kept) => Kept) => Kept;
  /** False when the browser forgets it as soon as the page is closed. */
  readonly lasts: boolean;
}

/** A shelf with this name. Where the browser keeps nothing, it lasts as long as the page is open. */
export function shelfFor<Kept>(name: string, empty: Kept): Shelf<Kept> {
  const key = `footprint-eval:${name}`;
  let here = empty;
  const lasts = ((): boolean => {
    try {
      localStorage.setItem(`${key}:try`, '');
      localStorage.removeItem(`${key}:try`);
      return true;
    } catch {
      return false;
    }
  })();
  const read = (): Kept => {
    try {
      return lasts ? (JSON.parse(localStorage.getItem(key) ?? 'null') as Kept | null) ?? empty : here;
    } catch {
      return empty;
    }
  };
  return {
    read,
    lasts,
    change: (how) => {
      here = how(read());
      if (lasts) localStorage.setItem(key, JSON.stringify(here));
      return here;
    },
  };
}
