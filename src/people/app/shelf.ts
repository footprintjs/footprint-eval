/** Something that this browser keeps between two visits. */
export interface Shelf<Kept> {
  /** As it is now, also when the page is open twice. The same object, until something changes. */
  readonly read: () => Kept;
  readonly change: (how: (now: Kept) => Kept) => void;
  /** Tells when something may have changed, here or on the same page in another tab. Gives back how to stop. */
  readonly watch: (tell: () => void) => () => void;
  /** False when the browser forgets it as soon as the page is closed. */
  readonly lasts: () => boolean;
}
/** Gives the shelf with this name, always the same one. */
export type ShelfFor = <Kept>(name: string, empty: Kept) => Shelf<Kept>;

function canKeep(key: string): boolean {
  try {
    localStorage.setItem(key, '');
    localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

/** What is kept there. A store that is full can still be read. */
function keptIn(key: string): string {
  try {
    return localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

function shelf<Kept>(key: string, empty: Kept): Shelf<Kept> {
  const watchers = new Set<() => void>();
  let [text, lasts] = [keptIn(key), canKeep(`${key}:try`)];
  let kept = understood<Kept>(text) ?? empty;
  const read = (): Kept => {
    const now = lasts ? keptIn(key) : text;
    if (now !== text) [text, kept] = [now, understood(now) ?? empty];
    return kept;
  };
  return {
    read,
    lasts: () => lasts,
    change: (how) => {
      kept = how(read());
      text = JSON.stringify(kept);
      try {
        if (lasts) localStorage.setItem(key, text);
      } catch {
        // The browser's store is full. From here on it lasts as long as the page is open, and the page says so.
        lasts = false;
      }
      for (const tell of watchers) tell();
    },
    watch: (tell) => {
      watchers.add(tell);
      addEventListener('storage', tell);
      return () => { watchers.delete(tell); removeEventListener('storage', tell); };
    },
  };
}

function understood<Kept>(text: string): Kept | undefined {
  try {
    return (JSON.parse(text) as Kept | null) ?? undefined;
  } catch {
    return undefined;
  }
}

/** All shelves of this page. Where the browser keeps nothing, they last as long as the page is open. */
export function openShelves(): ShelfFor {
  const open = new Map<string, unknown>();
  return <Kept,>(name: string, empty: Kept): Shelf<Kept> => {
    if (!open.has(name)) open.set(name, shelf(`footprint-eval:${name}`, empty));
    return open.get(name) as Shelf<Kept>;
  };
}
