import { describe, it, expect } from 'vitest';
import {
  LIPO3000_VESSELS, lipo3000VesselById, transfectionPlan, P3000_UL_PER_UG_DNA,
} from './transfection';

const v = (id: string) => {
  const found = lipo3000VesselById(id);
  if (!found) throw new Error(`no vessel ${id}`);
  return found;
};

// Reference values transcribed verbatim from the two Thermo Fisher documents.
// [1] = Lipofectamine 3000 Protocol MAN0009872 Rev C.0 (96/24/6-well core table).
// [2] = Lipofectamine 3000 scaling table (adds 48/12-well, 60 mm, 10 cm, T75, T175).
describe('Lipofectamine 3000 per-well table (MAN0009872 [1] and scaling guide [2])', () => {
  it('96-well matches the core protocol table [1]', () => {
    const w = v('well96');
    expect(w.dnaUg).toEqual([0.1, 0.1]);        // 100 ng DNA
    expect(w.p3000Ul).toEqual([0.2, 0.2]);       // 0.2 µL P3000
    expect(w.lipoLowUl).toBe(0.15);              // Lipofectamine 0.15 and 0.3 µL
    expect(w.lipoHighUl).toBe(0.3);
    expect(w.optiMemPerSideUl).toBe(5);          // Opti-MEM 2 × 5 µL
    expect(w.growthMediumMl).toBe(0.1);          // 100 µL growth medium
    expect(w.coreProtocol).toBe(true);
  });

  it('24-well matches the core protocol table [1]', () => {
    const w = v('well24');
    expect(w.dnaUg).toEqual([0.5, 0.5]);         // 500 ng DNA
    expect(w.p3000Ul).toEqual([1, 1]);           // 1 µL P3000
    expect(w.lipoLowUl).toBe(0.75);              // 0.75 and 1.5 µL
    expect(w.lipoHighUl).toBe(1.5);
    expect(w.optiMemPerSideUl).toBe(25);         // 2 × 25 µL
    expect(w.growthMediumMl).toBe(0.5);          // 500 µL
  });

  it('6-well matches the core protocol table [1]', () => {
    const w = v('well6');
    expect(w.dnaUg).toEqual([2.5, 2.5]);         // 2500 ng DNA
    expect(w.p3000Ul).toEqual([5, 5]);           // 5 µL P3000
    expect(w.lipoLowUl).toBe(3.75);              // 3.75 and 7.5 µL
    expect(w.lipoHighUl).toBe(7.5);
    expect(w.optiMemPerSideUl).toBe(125);        // 2 × 125 µL
    expect(w.growthMediumMl).toBe(2);            // 2 mL
  });

  it('12-well matches the scaling guide [2]', () => {
    const w = v('well12');
    expect(w.dnaUg).toEqual([1, 1]);
    expect(w.p3000Ul).toEqual([2, 2]);
    expect(w.lipoLowUl).toBe(1.5);
    expect(w.lipoHighUl).toBe(3);
    expect(w.optiMemPerSideUl).toBe(50);         // 2 × 50 µL
    expect(w.growthMediumMl).toBe(1);            // 1 mL
    expect(w.factor).toBe(2.0);
    expect(w.coreProtocol).toBe(false);
  });

  it('48-well matches the scaling guide [2], keeping its printed 0.37 µL', () => {
    const w = v('well48');
    expect(w.dnaUg).toEqual([0.25, 0.25]);
    expect(w.p3000Ul).toEqual([0.5, 0.5]);
    expect(w.lipoLowUl).toBe(0.37);              // printed "0.37, 0.75" (not 0.375)
    expect(w.lipoHighUl).toBe(0.75);
    expect(w.optiMemPerSideUl).toBe(12.5);       // 2 × 12.5 µL
    expect(w.growthMediumMl).toBe(0.25);         // 250 µL
  });

  it('60 mm dish keeps the published DNA/P3000 ranges [2] without averaging', () => {
    const w = v('dish60');
    expect(w.dnaUg).toEqual([5.5, 11]);          // 5.5–11 µg, kept as a range
    expect(w.p3000Ul).toEqual([11, 22]);         // 11–22 µL
    expect(w.lipoLowUl).toBe(8.25);
    expect(w.lipoHighUl).toBe(16.5);
    expect(w.optiMemPerSideUl).toBe(250);        // 2 × 250 µL
    expect(w.growthMediumMl).toBe(5);            // 5 mL
    expect(w.factor).toBe(11.05);
  });

  it('10 cm dish, T75 and T175 match the scaling guide [2]', () => {
    expect(v('dish100').dnaUg).toEqual([14, 28]);
    expect(v('dish100').lipoLowUl).toBe(21.7);
    expect(v('dish100').lipoHighUl).toBe(43.4);
    expect(v('t75').dnaUg).toEqual([20, 40]);
    expect(v('t75').lipoLowUl).toBe(29.6);
    expect(v('t175').dnaUg).toEqual([46, 90]);
    expect(v('t175').lipoHighUl).toBe(138);
  });

  it('P3000 is 2 µL per µg DNA for every vessel (MAN0009872 rule)', () => {
    expect(P3000_UL_PER_UG_DNA).toBe(2);
    for (const w of LIPO3000_VESSELS) {
      expect(w.p3000Ul[0], w.id).toBeCloseTo(w.dnaUg[0] * 2, 9);
      expect(w.p3000Ul[1], w.id).toBeCloseTo(w.dnaUg[1] * 2, 9);
    }
  });

  it('the low Lipofectamine dose is always below the high dose', () => {
    for (const w of LIPO3000_VESSELS) {
      expect(w.lipoLowUl, w.id).toBeLessThan(w.lipoHighUl);
    }
  });

  it('the DNA-lipid complex per well is the two Opti-MEM tubes combined 1:1', () => {
    // [1]: DNA-lipid complex added per well = 10 µL (96-well), 50 µL (24-well), 250 µL
    // (6-well), i.e. 5+5, 25+25, 125+125 — diluted DNA + diluted Lipofectamine.
    expect(v('well96').optiMemPerSideUl * 2).toBe(10);
    expect(v('well24').optiMemPerSideUl * 2).toBe(50);
    expect(v('well6').optiMemPerSideUl * 2).toBe(250);
  });
});

describe('scaling a per-well table to a whole plate', () => {
  it('a full 96-well plate with 10% overage scales every amount by 96 × 1.1', () => {
    const plan = transfectionPlan({ vesselId: 'well96', wells: 96, overagePercent: 10 });
    if (!plan) throw new Error('no plan');
    expect(plan.reactions).toBeCloseTo(105.6, 9);           // 96 × 1.1
    expect(plan.dnaUgTotal[0]).toBeCloseTo(10.56, 9);        // 0.1 × 105.6
    expect(plan.p3000UlTotal[0]).toBeCloseTo(21.12, 9);      // 0.2 × 105.6
    expect(plan.optiMemDnaUlTotal).toBeCloseTo(528, 6);      // 5 × 105.6
    expect(plan.optiMemLipoUlTotal).toBeCloseTo(528, 6);
    expect(plan.lipoLowUlTotal).toBeCloseTo(15.84, 9);       // 0.15 × 105.6
    expect(plan.lipoHighUlTotal).toBeCloseTo(31.68, 9);      // 0.3 × 105.6
    expect(plan.growthMediumMlTotal).toBeCloseTo(10.56, 9);  // 0.1 × 105.6
    // Per-well figures are the untouched published amounts.
    expect(plan.dnaUgPerWell).toEqual([0.1, 0.1]);
    expect(plan.lipoHighUlPerWell).toBe(0.3);
  });

  it('a 6-well plate with no overage is exactly six reactions', () => {
    const plan = transfectionPlan({ vesselId: 'well6', wells: 6 });
    if (!plan) throw new Error('no plan');
    expect(plan.reactions).toBe(6);
    expect(plan.dnaUgTotal).toEqual([15, 15]);               // 2.5 × 6
    expect(plan.p3000UlTotal).toEqual([30, 30]);             // 5 × 6
    expect(plan.lipoLowUlTotal).toBeCloseTo(22.5, 9);        // 3.75 × 6
    expect(plan.lipoHighUlTotal).toBe(45);                   // 7.5 × 6
    expect(plan.optiMemDnaUlTotal).toBe(750);                // 125 × 6
    expect(plan.growthMediumMlTotal).toBe(12);               // 2 × 6
  });

  it('scales a ranged dish (60 mm) at both ends of the range', () => {
    const plan = transfectionPlan({ vesselId: 'dish60', wells: 4 });
    if (!plan) throw new Error('no plan');
    expect(plan.dnaUgTotal).toEqual([22, 44]);               // 5.5–11 × 4
    expect(plan.p3000UlTotal).toEqual([44, 88]);             // 11–22 × 4
  });

  it('floors a fractional well count and never returns NaN or Infinity', () => {
    const plan = transfectionPlan({ vesselId: 'well24', wells: 11.9, overagePercent: 0 });
    if (!plan) throw new Error('no plan');
    expect(plan.wells).toBe(11);
    for (const [, value] of Object.entries(plan)) {
      if (typeof value === 'number') expect(Number.isFinite(value)).toBe(true);
    }
  });

  it('returns a zeroed plan for zero wells, not NaN', () => {
    const plan = transfectionPlan({ vesselId: 'well96', wells: 0 });
    if (!plan) throw new Error('no plan');
    expect(plan.reactions).toBe(0);
    expect(plan.dnaUgTotal).toEqual([0, 0]);
    expect(plan.lipoHighUlTotal).toBe(0);
  });

  it('returns null for an unknown vessel', () => {
    expect(transfectionPlan({ vesselId: 'nope', wells: 1 })).toBeNull();
  });
});
