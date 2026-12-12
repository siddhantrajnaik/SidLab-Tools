import { describe, it, expect } from 'vitest';
import { planDigest, glycerolPercent } from './digest';

// NEB typical reaction (Optimizing Restriction Endonuclease Reactions): 1 ug DNA, 5 uL 10X NEBuffer,
// 10 units (usually 1 uL) enzyme, total 50 uL.
describe('digest set-up', () => {
  const p = planDigest({ massUg: 1, dnaConcNgUl: 500, unitsPerUg: 10, enzymeUnitsPerUl: 10, totalUl: 50, enzymeGlycerolPct: 50 });
  it('reproduces the NEB typical reaction', () => {
    expect(p.units).toBe(10);
    expect(p.enzymeUl).toBeCloseTo(1, 10);
    expect(p.bufferUl).toBeCloseTo(5, 10);
    expect(p.dnaUl).toBeCloseTo(2, 10);
    expect(p.waterUl).toBeCloseTo(42, 10);
  });
  it('1 uL of 50% glycerol enzyme in 50 uL is 1% glycerol', () => {
    expect(p.glycerolPct).toBeCloseTo(1, 10);
    expect(p.warnings).toEqual([]);
  });
  it('enzyme at 10% of the volume is exactly 5% glycerol and does not warn', () => {
    expect(glycerolPercent(5, 50, 50)).toBeCloseTo(5, 10);
    const q = planDigest({ massUg: 1, dnaConcNgUl: 500, unitsPerUg: 50, enzymeUnitsPerUl: 10, totalUl: 50, enzymeGlycerolPct: 50 });
    expect(q.enzymeUl).toBeCloseTo(5, 10);
    expect(q.warnings.some(w => w.includes('5%'))).toBe(false);
  });
  it('above 5% glycerol warns about star activity', () => {
    const q = planDigest({ massUg: 1, dnaConcNgUl: 500, unitsPerUg: 60, enzymeUnitsPerUl: 10, totalUl: 50, enzymeGlycerolPct: 50 });
    expect(q.glycerolPct).toBeCloseTo(6, 10);
    expect(q.warnings.some(w => w.includes('5%'))).toBe(true);
  });
  it('errors when DNA + buffer + enzyme exceed the total volume', () => {
    const q = planDigest({ massUg: 1, dnaConcNgUl: 10, unitsPerUg: 10, enzymeUnitsPerUl: 10, totalUl: 50, enzymeGlycerolPct: 50 });
    expect(q.error).toBeTruthy(); // 100 uL of DNA
  });
  it('errors on missing input', () => {
    expect(planDigest({ massUg: NaN, dnaConcNgUl: 500, unitsPerUg: 10, enzymeUnitsPerUl: 10, totalUl: 50, enzymeGlycerolPct: 50 }).error).toBeTruthy();
  });
  it('notes under 1 unit per ug as below the unit definition', () => {
    const q = planDigest({ massUg: 1, dnaConcNgUl: 500, unitsPerUg: 0.5, enzymeUnitsPerUl: 10, totalUl: 50, enzymeGlycerolPct: 50 });
    expect(q.warnings.some(w => w.includes('1 unit'))).toBe(true);
  });
});
