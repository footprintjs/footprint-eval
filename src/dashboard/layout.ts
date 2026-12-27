/** Where everything stands on the map, in pixels. */
export interface Layout {
  readonly width: number;
  readonly height: number;
  /** On a narrow screen the question stands above its tiles instead of beside them, and the names stand upright. */
  readonly stacked: boolean;
  /** How many letters of a question fit. */
  readonly letters: number;
  readonly slot: number;
  readonly rowHeight: number;
  /** Where the bars stand, where the names of the slots hang, and where the first row begins. */
  readonly barsAt: number;
  readonly rowsAt: number;
  readonly x: (slot: number) => number;
}

/** What the map has to make room for. */
export interface Content {
  readonly columns: number;
  readonly versions: number;
  readonly rows: number;
  /** Letters of the longest question, and of the longest name of a slot. */
  readonly question: number;
  readonly name: number;
}

/** A tile must be wide enough to be pressed. Below that the map gets wider than the screen and scrolls. */
const slotFrom = 24;
const slotTo = 64;
export const gap = 16;
const letter = 6.8;
export const barHeight = 40;
/** Letters of a slanted name. The whole name is there on hover. */
export const nameLetters = 16;

export function layoutOf(room: number, { columns, versions, rows, question, name }: Content): Layout {
  const stacked = room < 560;
  // Slanted names hang to the left of their slot, so the questions get no less room than those need.
  const left = stacked ? 2 : Math.min(room * 0.42, 290, Math.max(question * letter + 18, 110));
  const gaps = versions === 1 ? 0 : (columns - 1) * gap;
  const slot = Math.min(Math.max((room - left - gaps) / (columns * versions), slotFrom), slotTo);
  const barsAt = (versions === 1 ? 16 : 40) + barHeight;
  const rowsAt = barsAt + 16 + Math.min(name, nameLetters) * letter * (stacked ? 1 : 0.6);
  const rowHeight = stacked ? 48 : 27;
  const x = (at: number): number => left + at * slot + (versions === 1 ? 0 : Math.floor(at / versions) * gap);
  return { stacked, slot, rowHeight, barsAt, rowsAt, x, letters: Math.floor((stacked ? room : left - 12) / letter), width: Math.max(x(columns * versions - 1) + slot, room), height: rowsAt + rows * rowHeight + 4 };
}

/** Leaves out the middle, because questions of one kind often begin alike and differ near the end. */
export function cut(text: string, letters: number): string {
  if (text.length <= letters) return text;
  const end = Math.floor((letters - 1) * 0.55);
  return `${text.slice(0, Math.max(letters - 1 - end, 1)).trimEnd()}…${end > 0 ? text.slice(-end).trimStart() : ''}`;
}

const steps: Readonly<Record<string, readonly [number, number]>> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };

/** Where an arrow key leads: to the next tile in that direction, over empty places, or nowhere. */
export function nextTile(key: string, row: number, slot: number, isThere: (row: number, slot: number) => boolean | undefined): readonly [number, number] | undefined {
  const step = steps[key];
  if (step === undefined) return undefined;
  let [r, s] = [row + step[0], slot + step[1]];
  while (isThere(r, s) === false) [r, s] = [r + step[0], s + step[1]];
  return isThere(r, s) ? [r, s] : undefined;
}
