// Unit tests for the display-only cents formatter used by the wallet engine preview (#91).
import { describe, expect, it } from 'vitest';

import { formatCents } from '../src/screens/format-cents';

describe('formatCents', () => {
  it.each([
    [0, '$0.00'],
    [5, '$0.05'],
    [23, '$0.23'],
    [10000, '$100.00'],
    [-855, '-$8.55'],
    [-10000, '-$100.00'],
    [123456789, '$1,234,567.89'],
    [-1, '-$0.01'],
    [999999999999, '$9,999,999,999.99'],
  ])('%d -> %s', (cents, expected) => {
    expect(formatCents(cents)).toBe(expected);
  });

  it('rejects amounts that are not integer cents', () => {
    expect(() => formatCents(1.5)).toThrow(TypeError);
    expect(() => formatCents(Number.NaN)).toThrow(TypeError);
  });
});
