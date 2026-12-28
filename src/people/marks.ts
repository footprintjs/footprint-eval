import { createHash } from 'node:crypto';

import type { JudgeColumn } from '../criteria/index.js';

/** Stands for some texts. Another letter makes another mark. */
export const markOf = (...texts: readonly string[]): string => createHash('sha256').update(JSON.stringify(texts)).digest('hex');

/** Stands for the words of a column. A person who judged by other words judged something else. */
export const wordsOf = ({ name, asks, good, bad, cannotTell = '' }: JudgeColumn): string => markOf(name, asks, good, bad, cannotTell);
