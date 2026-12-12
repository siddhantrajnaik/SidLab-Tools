import { describe, it, expect } from 'vitest';
import { ammoniumSulfate, pFactor, SAT_TABLE } from './ammsulfate';

const run = (s1: number, s2: number, tempC: number, volumeMl = 1000) => ammoniumSulfate({ s1, s2, tempC, volumeMl });

describe('P factor', () => {
  it('reproduces the values Wingfield prints: 0.2722 at 0 C and 0.2945 at 25 C', () => {
    expect(pFactor(SAT_TABLE.find(r => r.tempC === 0)!)).toBeCloseTo(0.2722, 4);
    expect(pFactor(SAT_TABLE.find(r => r.tempC === 25)!)).toBeCloseTo(0.2945, 4);
  });
  it('Gsat equals molarity x 132.14 for each tabulated temperature (Table A.3F.1)', () => {
    const molarity: Record<number, number> = { 0: 3.9, 10: 3.97, 20: 4.06, 25: 4.1 };
    for (const r of SAT_TABLE) expect(r.gSat).toBeCloseTo(molarity[r.tempC] * 132.14, 1);
  });
});

describe('grams to add per litre', () => {
  // Hand computation: Gsat (S2 - S1) / (1 - P S2) with the Table A.3F.1 constants.
  it('0 to 50% at 20 C is 313.8 g/L', () => expect(run(0, 50, 20).gramsPerLitre).toBeCloseTo(313.82, 1));
  it('0 to 50% at 0 C is 298.3 g/L', () => expect(run(0, 50, 0).gramsPerLitre).toBeCloseTo(298.26, 1));
  it('20 to 70% at 20 C is 336.7 g/L', () => expect(run(20, 70, 20).gramsPerLitre).toBeCloseTo(336.70, 1));
  it('20 to 70% at 25 C is 341.2 g/L', () => expect(run(20, 70, 25).gramsPerLitre).toBeCloseTo(341.24, 1));
  it('0 to 45% at 20 C is 277.7 g/L', () => expect(run(0, 45, 20).gramsPerLitre).toBeCloseTo(277.72, 1));

  it('0 to 100% lands within 1.5 g of the Table A.3F.1 grams to add to 1 L of water', () => {
    const printed: Record<number, number> = { 0: 706.8, 10: 730.5, 20: 755.8, 25: 766.8 };
    for (const t of [0, 10, 20, 25]) expect(Math.abs(run(0, 100, t).gramsPerLitre! - printed[t])).toBeLessThan(1.5);
  });
  it('scales with volume', () => expect(run(0, 50, 20, 250).grams).toBeCloseTo(313.82 / 4, 1));
});

describe('saturated solution volume', () => {
  it("Wingfield's example: 100 ml of 20% to 70% takes 166.66 ml of saturated solution", () => {
    expect(run(20, 70, 0, 100).satVolumeMl).toBeCloseTo(166.67, 1);
  });
  it('is not offered for a 100% target (it would be infinite)', () => expect(run(0, 100, 20).satVolumeMl).toBeUndefined());
});

describe('input checks', () => {
  it('rejects a lower or equal target', () => {
    expect(run(50, 40, 20).error).toBeDefined();
    expect(run(50, 50, 20).error).toBeDefined();
  });
  it('rejects out-of-range saturation, unlisted temperature and empty input', () => {
    expect(run(-1, 40, 20).error).toBeDefined();
    expect(run(0, 101, 20).error).toBeDefined();
    expect(run(0, 40, 4).error).toBeDefined();
    expect(run(NaN, 40, 20).error).toBeDefined();
    expect(run(0, 40, 20, 0).error).toBeDefined();
  });
});
