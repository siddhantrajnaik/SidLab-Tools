import { describe, it, expect } from 'vitest';
import { formatScientific } from './utils';

describe('formatScientific', () => {
  it('never rounds a real, small value to 0.00', () => {
    // 0.1 M acetic acid has [H+] = 1.32e-3 M; this used to display as "0.00".
    expect(formatScientific(1.3155e-3)).toBe('1.32e-3');
    expect(formatScientific(0.0075)).toBe('7.50e-3');
    expect(formatScientific(-0.004)).toBe('-4.00e-3');
  });

  it('keeps three significant figures between 0.01 and 1, instead of two decimals', () => {
    // toFixed(2) showed 0.0123 as "0.01" (19% low) and 0.0256 pmol as "0.03".
    expect(formatScientific(0.0123)).toBe('0.0123');
    expect(formatScientific(0.045)).toBe('0.045');
    expect(formatScientific(0.0256)).toBe('0.0256');
  });

  it('keeps ordinary values in fixed notation', () => {
    expect(formatScientific(0.05)).toBe('0.05');
    expect(formatScientific(12.3456)).toBe('12.35');
    expect(formatScientific(9999)).toBe('9999.00');
  });

  it('switches large values to exponential', () => {
    expect(formatScientific(1.6e5)).toBe('1.60e+5');
  });

  it('shows zero as 0', () => {
    expect(formatScientific(0)).toBe('0');
  });
});
