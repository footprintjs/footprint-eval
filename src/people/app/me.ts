import { useState, useSyncExternalStore } from 'react';

import { calledAs, type Person } from '../file.js';
import type { Shelf, ShelfFor } from './shelf.js';

interface Browser {
  readonly id: string;
  /** The name that was typed last. */
  readonly name: string;
}

const newId = (): string => [...crypto.getRandomValues(new Uint8Array(16))].map((byte) => byte.toString(16).padStart(2, '0')).join('');

function browserIn(shelfFor: ShelfFor): Shelf<Browser> {
  const shelf = shelfFor<Browser>('browser', { id: '', name: '' });
  if (shelf.read().id === '') shelf.change((now) => ({ ...now, id: newId() }));
  return shelf;
}

/** Who presses the buttons, the same person on every page that this browser opens. Every name is another person, so two people at one computer do not mix. */
export function useMe(shelfFor: ShelfFor): readonly [me: Person, rename: (name: string) => void, typed: string] {
  const [shelf] = useState(() => browserIn(shelfFor));
  // Only this tab's own name counts, because somebody else may type theirs in another one.
  const [name, setName] = useState(() => shelf.read().name);
  const rename = (next: string): void => { setName(next); shelf.change((now) => ({ ...now, name: next })); };
  return [{ id: `${shelf.read().id}/${calledAs(name)}`, name: name.trim() }, rename, name];
}

/** What lies on a shelf, always as it is now. */
export const useShelf = <Kept,>(shelf: Shelf<Kept>): Kept => useSyncExternalStore(shelf.watch, shelf.read, shelf.read);
