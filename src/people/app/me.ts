import { shelfFor, type Shelf } from './shelf.js';

/** Who presses the buttons. The name is typed, and the id belongs to this browser. */
export interface Me {
  readonly id: string;
  readonly name: string;
}

const newId = (): string => [...crypto.getRandomValues(new Uint8Array(16))].map((byte) => byte.toString(16).padStart(2, '0')).join('');

/** The same person on every page that this browser opens. */
export function myShelf(): Shelf<Me> {
  const shelf = shelfFor<Me>('me', { id: '', name: '' });
  shelf.change((me) => (me.id === '' ? { ...me, id: newId() } : me));
  return shelf;
}
