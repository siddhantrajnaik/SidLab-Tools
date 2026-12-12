import { describe, it, expect } from 'vitest';
import {
  planGoldenGate, cyclingFor, pmolFromNg, ngFromPmol, DNA_MW_PER_BP,
  NEB_PMOL_EACH, PGGASELECT_BP, PGGASELECT_NG_FOR_005_PMOL, RATIO_OPTIONS,
} from './goldengate';

// Reference values from the NEB E1601 manual (version 2.0):
//   Destination plasmid 0.05 pmol; pGGAselect = 2,220 bp = 75 ng = 0.05 pmol.
//   Precloned inserts 0.05 pmol each; amplicon inserts at a 1:1 molar ratio.
//   650 g/mol per bp (NEBioCalculator convention).
describe('NEB constants and conversion', () => {
  it('uses NEB 650 g/mol per bp', () => expect(DNA_MW_PER_BP).toBe(650));
  it('destination plasmid and precloned inserts are 0.05 pmol each', () => expect(NEB_PMOL_EACH).toBe(0.05));
  it('pGGAselect 75 ng / 2220 bp rounds to NEB’s 0.05 pmol', () => {
    expect(pmolFromNg(PGGASELECT_NG_FOR_005_PMOL, PGGASELECT_BP)).toBeCloseTo(0.05, 2);
  });
  it('0.05 pmol of pGGAselect is ~72 ng (NEB rounds this to 75)', () => {
    expect(ngFromPmol(0.05, PGGASELECT_BP)).toBeCloseTo(72.15, 2);
  });
  it('offers NEB 1:1 and Addgene 2:1 and 3:1, never an averaged ratio', () => {
    expect(RATIO_OPTIONS.map(r => r.ratio)).toEqual([1, 2, 3]);
  });
});

describe('cycling program by insert number (NEB suggested assembly protocol)', () => {
  it('single insert', () => expect(cyclingFor(1)).toMatch(/37 .C 5 min .cloning/));
  it('2-10 inserts: 30 cycles of 37/16 for 1 min', () => expect(cyclingFor(5)).toMatch(/1 min.*16.*1 min.*x 30/));
  it('11-20+ inserts: 30 cycles of 37/16 for 5 min', () => expect(cyclingFor(15)).toMatch(/5 min.*16.*5 min.*x 30/));
});

describe('assembly plan', () => {
  // NEB equimolar 1:1. Vector pGGAselect 0.05 pmol; one 1000 bp precloned insert at 1:1 = 0.05 pmol.
  // Hand computation: insert ng = 0.05 * 1000 * 650 / 1000 = 32.5 ng.
  const plan = planGoldenGate({
    vector: { length: 2220, concNgUl: 75, amount: 0.05, unit: 'pmol' },
    inserts: [{ length: 1000, concNgUl: 32.5, kind: 'precloned', purified: true }],
    insertRatio: 1,
  });
  it('vector is 0.05 pmol = 72.15 ng', () => {
    expect(plan.fragments[0].pmol).toBeCloseTo(0.05, 10);
    expect(plan.fragments[0].ng).toBeCloseTo(72.15, 2);
  });
  it('1:1 insert is 0.05 pmol = 32.5 ng = 1 µL at 32.5 ng/µL', () => {
    expect(plan.fragments[1].pmol).toBeCloseTo(0.05, 10);
    expect(plan.fragments[1].ng).toBeCloseTo(32.5, 8);
    expect(plan.fragments[1].volumeUl).toBeCloseTo(1, 8);
  });
  it('reaction is 20 µL: 2 µL buffer + 1 µL enzyme + DNA + water', () => {
    expect(plan.reactionUl).toBe(20);
    expect(plan.ligaseBufferUl).toBe(2);
    expect(plan.enzymeMixUl).toBe(1);
    // vector 72.15/75 = 0.962 µL + insert 1 µL = 1.962 µL DNA
    expect(plan.totalDnaUl).toBeCloseTo(0.962 + 1, 2);
    expect(plan.waterUl).toBeCloseTo(20 - 2 - 1 - (0.962 + 1), 2);
    expect(plan.warnings).toEqual([]);
    expect(plan.error).toBeUndefined();
  });

  it('a 2:1 ratio (Addgene) doubles each insert’s pmol and mass', () => {
    const p = planGoldenGate({
      vector: { length: 2220, concNgUl: 75, amount: 0.05, unit: 'pmol' },
      inserts: [{ length: 1000, concNgUl: 65, kind: 'precloned', purified: true }],
      insertRatio: 2,
    });
    expect(p.fragments[1].pmol).toBeCloseTo(0.10, 10);
    expect(p.fragments[1].ng).toBeCloseTo(65, 8);
  });

  it('accepts the vector amount in ng as well as pmol', () => {
    const p = planGoldenGate({
      vector: { length: 2220, concNgUl: 75, amount: 75, unit: 'ng' },
      inserts: [{ length: 1000, concNgUl: 32.5, kind: 'precloned', purified: true }],
      insertRatio: 1,
    });
    expect(p.fragments[0].pmol).toBeCloseTo(0.051975, 5);
  });

  it('uses 2 µL enzyme mix for more than 10 inserts', () => {
    const p = planGoldenGate({
      vector: { length: 2220, concNgUl: 75, amount: 0.05, unit: 'pmol' },
      inserts: Array.from({ length: 12 }, () => ({ length: 500, concNgUl: 20, kind: 'precloned' as const, purified: true })),
      insertRatio: 1,
    });
    expect(p.enzymeMixUl).toBe(2);
    expect(p.fragments).toHaveLength(13);
  });

  it('warns about an unpurified single amplicon insert over 1 µL', () => {
    // 0.05 pmol of a 2000 bp insert = 65 ng; at 10 ng/µL that is 6.5 µL, over the 1 µL limit.
    const p = planGoldenGate({
      vector: { length: 2220, concNgUl: 75, amount: 0.05, unit: 'pmol' },
      inserts: [{ length: 2000, concNgUl: 10, kind: 'amplicon', purified: false }],
      insertRatio: 1,
    });
    expect(p.warnings.some(w => w.includes('1 µL'))).toBe(true);
  });

  it('warns that multiple-insert amplicons must be purified', () => {
    const p = planGoldenGate({
      vector: { length: 2220, concNgUl: 75, amount: 0.05, unit: 'pmol' },
      inserts: [
        { length: 500, concNgUl: 50, kind: 'amplicon', purified: false },
        { length: 500, concNgUl: 50, kind: 'amplicon', purified: false },
      ],
      insertRatio: 1,
    });
    expect(p.warnings.some(w => w.includes('purified'))).toBe(true);
  });

  it('scales to 25 µL when the DNA does not fit in 20 µL', () => {
    const p = planGoldenGate({
      vector: { length: 2220, concNgUl: 5, amount: 0.05, unit: 'pmol' }, // 72.15/5 = 14.4 µL
      inserts: [{ length: 1000, concNgUl: 5, kind: 'precloned', purified: true }], // 32.5/5 = 6.5 µL
      insertRatio: 1,
    });
    expect(p.reactionUl).toBe(25);
    expect(p.ligaseBufferUl).toBe(2.5);
    expect(p.warnings.some(w => w.includes('25 µL'))).toBe(true);
  });

  it('errors when the DNA does not fit even in 25 µL', () => {
    const p = planGoldenGate({
      vector: { length: 2220, concNgUl: 2, amount: 0.05, unit: 'pmol' }, // 36 µL
      inserts: [{ length: 1000, concNgUl: 2, kind: 'precloned', purified: true }],
      insertRatio: 1,
    });
    expect(p.error).toMatch(/25 µL/);
  });

  it('reports a missing input and gives no numbers', () => {
    const p = planGoldenGate({
      vector: { length: 2220, concNgUl: NaN, amount: 0.05, unit: 'pmol' },
      inserts: [{ length: 1000, concNgUl: 32.5, kind: 'precloned', purified: true }],
      insertRatio: 1,
    });
    expect(p.error).toBeTruthy();
    expect(p.fragments).toEqual([]);
  });

  it('requires at least one insert', () => {
    const p = planGoldenGate({
      vector: { length: 2220, concNgUl: 75, amount: 0.05, unit: 'pmol' },
      inserts: [],
      insertRatio: 1,
    });
    expect(p.error).toMatch(/insert/);
  });
});
