/** 110 and 110.00 are one number. */
import { describe, expect, it } from 'vitest';

import { mentions } from './index.js';

describe('noughts after the point of a whole number', () => {
  it.each([
    ['It costs $110.00.', '110'],
    ['It costs $110.00.', '$110'],
    ['It costs 110 dollars.', '110.00'],
    ['It costs $110.', '$110.00'],
    ['It costs $110.00.', '110.0'],
    ['It costs **$110.00**, in blue', '110'],
    ['The total is 1,234.00', '1234'],
    ['In total,41,250.00 people', '41250'],
    ['In total,110.00', '110'],
    ['{"price":110.0,"size":"S"}', '110'],
    ['[5.00,120.00]', '120'],
    ['It is -5.0 degrees', '-5'],
    ['up by 12.0%', '12%'],
    ['Rs.110.00 only', '110'],
    ['价格是110.00元', '110'],
    ['It is ٤١٢٥٠.٠ now', '41250'],
    ['a 5.0kg bag', '5kg'],
    ['It is 110.00', '110.00'],
    ['It is 0.0', '0'],
  ])('%j contains %j', (text, phrase) => expect(mentions(text, phrase)).toBe(true));

  it.each([
    // A point can also part thousands, or the pieces of a version, a date or an address.
    ['It costs 41.000', '41'],
    ['Version 1.0.0', '1'],
    ['Version 1.0.2', '1'],
    ['Version 3.1.0', '1'],
    ['On 10.00.2026', '10'],
    ['At 10.0.0.1', '10'],
    ['It is v2.0', '2'],
    // Another number stays another number.
    ['It costs $110.05', '110'],
    ['It costs $110.50', '110'],
    ['It costs $1110.00', '110'],
    ['It costs $110.00', '0'],
    ['It costs $110.00', '00'],
    ['It costs $110.00', '1100'],
    ['It costs $100', '1.00'],
    ['It is -5.0 degrees', '5'],
  ])('%j does not contain %j', (text, phrase) => expect(mentions(text, phrase)).toBe(false));
});
