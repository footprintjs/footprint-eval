import type { Purse } from './money.js';
import type { About, Asked, Shelf } from './shelf.js';
import type { Turns } from './turns.js';
import type { JudgeSettings } from './types.js';

/** What all looks of one judge share. Only the two files that put the parts together see all of it. */
export interface Desk {
  readonly settings: Required<JudgeSettings>;
  readonly purse: Purse;
  readonly shelf: Shelf;
  readonly turns: Turns;
  readonly count: { calls: number; alreadyKnown: number; notAsked: number };
}

/** What one look is about. */
export interface Ticket {
  readonly asked: Asked;
  readonly about: About;
  /** False when the column compares with what the case expects, and the case expects no words. */
  readonly comparable: boolean;
}
