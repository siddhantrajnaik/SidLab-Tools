import { describe, it, expect } from 'vitest';
import { pmolFromNg, ngFromPmol, planAssembly, DNA_MW_PER_BP } from './gibson';

// Reference values: NEB NEBuilder HiFi DNA Assembly Cloning Kit manual (E5520 / E2621),
// "Optimal Quantities": "50 ng of 5,000 bp dsDNA is about 0.015 pmol; 50 ng of 500 bp is about 0.15 pmol".
describe('pmol from mass (NEB formula, 650 Da per bp)', () => {
  it('uses NEB 650 g/mol per bp', () => expect(DNA_MW_PER_BP).toBe(650));
  it('50 ng of 5,000 bp is 0.0154 pmol', () => expect(pmolFromNg(50, 5000)).toBeCloseTo(0.0153846, 6));
  it('50 ng of 500 bp is 0.154 pmol', () => expect(pmolFromNg(50, 500)).toBeCloseTo(0.153846, 5));
  it('round-trips', () => expect(ngFromPmol(pmolFromNg(37, 1234), 1234)).toBeCloseTo(37, 10));
  it('returns NaN for non-positive length', () => expect(Number.isNaN(pmolFromNg(50, 0))).toBe(true));
});

describe('assembly plan', () => {
  // Hand computation: vector 5000 bp, 50 ng = 0.0153846 pmol; one 1000 bp insert at 2x = 0.0307692 pmol
  // = 0.0307692 * 1000 * 650 / 1000 = 20 ng. Total 0.0461538 pmol, inside 0.03-0.2.
  const plan = planAssembly({
    vector: { length: 5000, concNgUl: 25, amount: 50, unit: 'ng' },
    inserts: [{ length: 1000, concNgUl: 10, unpurifiedPcr: false }],
  });
  it('picks the 2-3 fragment recipe: 1:2 ratio, 15 min, 0.03-0.2 pmol', () => {
    expect(plan.mode.pieces).toBe('2-3');
    expect(plan.mode.insertRatio).toBe(2);
    expect(plan.mode.minutes).toBe(15);
    expect([plan.mode.totalPmolMin, plan.mode.totalPmolMax]).toEqual([0.03, 0.2]);
  });
  it('computes insert pmol, mass and volumes', () => {
    expect(plan.fragments[0].pmol).toBeCloseTo(0.0153846, 6);
    expect(plan.fragments[1].pmol).toBeCloseTo(0.0307692, 6);
    expect(plan.fragments[1].ng).toBeCloseTo(20, 8);
    expect(plan.fragments[0].volumeUl).toBeCloseTo(2, 8);
    expect(plan.fragments[1].volumeUl).toBeCloseTo(2, 8);
    expect(plan.totalPmol).toBeCloseTo(0.0461538, 6);
    expect(plan.waterUl).toBeCloseTo(6, 8);
    expect(plan.totalDnaUl).toBeCloseTo(4, 8);
    expect(plan.warnings).toEqual([]);
  });
  it('uses a 5-fold excess for inserts under 200 bp', () => {
    const p = planAssembly({
      vector: { length: 5000, concNgUl: 25, amount: 50, unit: 'ng' },
      inserts: [{ length: 150, concNgUl: 5, unpurifiedPcr: false }],
    });
    expect(p.fragments[1].ratio).toBe(5);
    expect(p.fragments[1].pmol).toBeCloseTo(5 * 0.0153846, 6);
  });
  it('4-6 fragments: equimolar, 60 min, 0.2-0.5 pmol, vector given in pmol', () => {
    const p = planAssembly({
      vector: { length: 4000, concNgUl: 50, amount: 0.05, unit: 'pmol' },
      inserts: [1, 2, 3].map(() => ({ length: 1000, concNgUl: 20, unpurifiedPcr: false })),
    });
    expect(p.mode.pieces).toBe('4-6');
    expect(p.mode.minutes).toBe(60);
    p.fragments.forEach(f => expect(f.pmol).toBeCloseTo(0.05, 10));
    expect(p.totalPmol).toBeCloseTo(0.2, 10);
    // vector: 0.05 pmol * 4000 * 650 / 1000 = 130 ng -> 2.6 uL at 50 ng/uL
    expect(p.fragments[0].ng).toBeCloseTo(130, 8);
    expect(p.fragments[0].volumeUl).toBeCloseTo(2.6, 8);
  });
  it('warns when total pmol falls outside the recommended range', () => {
    const p = planAssembly({
      vector: { length: 5000, concNgUl: 25, amount: 20, unit: 'ng' },
      inserts: [{ length: 5000, concNgUl: 25, unpurifiedPcr: false }],
    });
    expect(p.warnings.some(w => w.includes('0.03'))).toBe(true);
  });
  it('errors when the DNA does not fit in 10 uL', () => {
    const p = planAssembly({
      vector: { length: 5000, concNgUl: 1, amount: 50, unit: 'ng' },
      inserts: [{ length: 1000, concNgUl: 1, unpurifiedPcr: false }],
    });
    expect(p.error).toMatch(/10/);
  });
  it('warns when unpurified PCR exceeds 20% of the 20 uL reaction (4 uL)', () => {
    const p = planAssembly({
      vector: { length: 5000, concNgUl: 25, amount: 50, unit: 'ng' },
      inserts: [{ length: 1000, concNgUl: 4, unpurifiedPcr: true }], // 20 ng / 4 = 5 uL
    });
    expect(p.warnings.some(w => w.includes('20%'))).toBe(true);
  });
  it('reports a missing input and gives no numbers', () => {
    const p = planAssembly({
      vector: { length: 5000, concNgUl: NaN, amount: 50, unit: 'ng' },
      inserts: [{ length: 1000, concNgUl: 10, unpurifiedPcr: false }],
    });
    expect(p.error).toBeTruthy();
  });
  it('gives no NEB recipe for more than 6 pieces', () => {
    const p = planAssembly({
      vector: { length: 4000, concNgUl: 50, amount: 0.05, unit: 'pmol' },
      inserts: Array.from({ length: 6 }, () => ({ length: 1000, concNgUl: 20, unpurifiedPcr: false })),
    });
    expect(p.error).toMatch(/6/);
  });
});
