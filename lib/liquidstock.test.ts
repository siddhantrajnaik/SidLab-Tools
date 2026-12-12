import { describe, it, expect } from 'vitest';
import { liquidStock, stockPrep } from './liquidstock';
import { parseFormula } from './formula';

// Merck Millipore catalogue 100317, hydrochloric acid fuming 37 %: density 1.19 g/cm3 at 20 °C.
// Hand computation: 10 × 37 × 1.19 / 36.458 = 12.077 M (python3).
describe('concentrated HCl, 37 % w/w, 1.19 g/mL', () => {
  const mw = parseFormula('HCl').mass;
  const s = liquidStock(37, 1.19, mw);

  it('is 12.08 M, the textbook figure for concentrated HCl', () => {
    expect(mw).toBeCloseTo(36.458, 3);
    expect(s.molarity).toBeCloseTo(12.0768, 3);
  });
  it('contains 0.4403 g HCl per mL', () => {
    expect(s.gramsPerMl).toBeCloseTo(0.4403, 4);
    expect(s.gramsPerL).toBeCloseTo(440.3, 1);
  });
  it('molality is 37 g per 63 g water: 16.1 mol/kg', () => {
    // (0.37/36.458) / 0.063 kg = 16.108
    expect(s.molality).toBeCloseTo(16.108, 2);
  });
  it('1 L of 1 M needs 82.8 mL', () => {
    const p = stockPrep(s.molarity, 1.19, 1, 1000);
    expect(p.reagentMl).toBeCloseTo(82.80, 2);
    expect(p.diluentMl).toBeCloseTo(917.20, 2);
    expect(p.reagentG).toBeCloseTo(98.54, 2);
  });
});

describe('edge cases', () => {
  it('rejects impossible input rather than returning a number', () => {
    expect(liquidStock(0, 1.19, 36.46).error).toBeTruthy();
    expect(liquidStock(101, 1.19, 36.46).error).toBeTruthy();
    expect(liquidStock(37, 0, 36.46).error).toBeTruthy();
    expect(liquidStock(37, 1.19, 0).error).toBeTruthy();
  });
  it('pure liquid has no molality', () => {
    expect(liquidStock(100, 1.049, 60.052).molality).toBeNull();
  });
  it('glacial acetic acid, 100 %, 1.049 g/mL, 60.05: 17.46 M', () => {
    // 10 × 100 × 1.049 / 60.052 = 17.468
    expect(liquidStock(100, 1.049, 60.052).molarity).toBeCloseTo(17.468, 2);
  });
  it('refuses a target stronger than the reagent', () => {
    expect(stockPrep(12, 1.19, 15, 100).error).toBeTruthy();
  });
});
