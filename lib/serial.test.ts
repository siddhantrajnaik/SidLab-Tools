import { describe, it, expect } from 'vitest';
import { serialPlan, foldForRange, stepsForRange } from './serial';

describe('10-fold series from 1000 units, 5 tubes, 10 µL transfers', () => {
  const p = serialPlan({ stockConc: 1000, fold: 10, tubes: 5, transferUl: 10 });
  it('concentrations are 100, 10, 1, 0.1, 0.01', () => {
    const want = [100, 10, 1, 0.1, 0.01];
    p.steps.forEach((s, i) => expect(s.concentration).toBeCloseTo(want[i], 10));
    expect(p.steps[4].totalFold).toBeCloseTo(1e5, 6);
  });
  it('each tube is 10 µL + 90 µL diluent = 100 µL', () => {
    expect(p.steps[0].diluentUl).toBe(90);
    expect(p.steps[0].mixedUl).toBe(100);
  });
  it('90 µL is left in all but the last tube, which keeps 100 µL', () => {
    expect(p.steps[0].leftUl).toBe(90);
    expect(p.steps[3].leftUl).toBe(90);
    expect(p.steps[4].leftUl).toBe(100);
    expect(p.totalDiluentUl).toBe(450);
    expect(p.stockUl).toBe(10);
  });
});

describe('2-fold series, 50 µL transfers', () => {
  it('50 µL diluent, 100 µL per tube, concentration halves', () => {
    const p = serialPlan({ stockConc: 80, fold: 2, tubes: 3, transferUl: 50 });
    expect(p.steps.map(s => s.concentration)).toEqual([40, 20, 10]);
    expect(p.steps[0].diluentUl).toBe(50);
    expect(p.steps[0].mixedUl).toBe(100);
  });
});

describe('flags', () => {
  it('flags a transfer under 1 µL', () => {
    const p = serialPlan({ stockConc: 1, fold: 10, tubes: 2, transferUl: 0.5 });
    expect(p.steps.every(s => s.tooSmall)).toBe(true);
    expect(serialPlan({ stockConc: 1, fold: 10, tubes: 2, transferUl: 1 }).steps[0].tooSmall).toBe(false);
  });
  it('flags tubes with less left than needed', () => {
    const p = serialPlan({ stockConc: 1, fold: 2, tubes: 3, transferUl: 10, neededUl: 15 });
    // mixed 20 µL; 10 µL left in tubes 1-2, 20 in the last
    expect(p.steps.map(s => s.lowVolume)).toEqual([true, true, false]);
  });
  it('rejects bad input', () => {
    expect(serialPlan({ stockConc: 0, fold: 10, tubes: 3, transferUl: 10 }).error).toBeTruthy();
    expect(serialPlan({ stockConc: 1, fold: 1, tubes: 3, transferUl: 10 }).error).toBeTruthy();
    expect(serialPlan({ stockConc: 1, fold: 10, tubes: 0, transferUl: 10 }).error).toBeTruthy();
    expect(serialPlan({ stockConc: 1, fold: 10, tubes: 2.5, transferUl: 10 }).error).toBeTruthy();
    expect(serialPlan({ stockConc: 1, fold: 10, tubes: 3, transferUl: 0 }).error).toBeTruthy();
  });
});

describe('range helpers', () => {
  it('1000 to 1 in 6 steps is 3.162-fold (half-log)', () => {
    expect(foldForRange(1000, 1, 6)).toBeCloseTo(3.1622776601683795, 9); // 1000^(1/6) = 10^0.5
  });
  it('1000 to 1 at 10-fold is exactly 3 steps; 1000 to 0.5 needs 4', () => {
    expect(stepsForRange(1000, 1, 10)).toBe(3);
    expect(stepsForRange(1000, 0.5, 10)).toBe(4);
  });
  it('returns null for an end above the start', () => {
    expect(foldForRange(1, 10, 3)).toBeNull();
    expect(stepsForRange(1, 10, 2)).toBeNull();
  });
});
