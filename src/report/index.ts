/**
 * The results as plain text, with the cases that need a person first. It also says what the strategies you brought object to, and names every file that was left out.
 *
 * It decides nothing. Line breaks and control characters from a file are written out, so that no tool or model can add a line to a report.
 */
export { changesText, type NumberedChanges } from './changes.js';
export { columnLines } from './columns.js';
export { evaluationText } from './evaluation.js';
export { leftOut } from './leftOut.js';
export { countOf, inFull, linesOf } from './lines.js';
export { mixUpLine, mixUpLines, mixUpRemarks, sameSetUpLines } from './mixUps.js';
export { amountOf, digitsApart, digitsOf, unknownLines, wordFor } from './numbers.js';
