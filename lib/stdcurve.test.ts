import { describe, it, expect } from 'vitest';
import { fitStandards, readUnknown, parseRows, Point } from './stdcurve';

// Reference values computed with numpy.polyfit (numpy 2.5.3) on the same data.
const xs = [0, 125, 250, 500, 750, 1000, 1500, 2000];
const ys = [0.0, 0.072, 0.139, 0.268, 0.381, 0.489, 0.655, 0.790];
const std: Point[] = xs.map((conc, i) => ({ conc, abs: ys[i] }));

describe('fit against numpy.polyfit', () => {
  it('linear: intercept, slope, R2 and residual SD', () => {
    const f = fitStandards(std, 'linear', false).fit!;
    expect(f.coeffs[0]).toBeCloseTo(0.04402603, 7);
    expect(f.coeffs[1]).toBeCloseTo(0.00039866, 8);
    expect(f.r2).toBeCloseTo(0.9830843, 6);
    expect(f.residualSd!).toBeCloseTo(0.03966065, 6);
  });
  it('quadratic: coefficients, R2 and residual SD', () => {
    const f = fitStandards(std, 'quadratic', false).fit!;
    expect(f.coeffs[0]).toBeCloseTo(1.10866198e-3, 8);
    expect(f.coeffs[1]).toBeCloseTo(5.76003903e-4, 9);
    expect(f.coeffs[2]).toBeCloseTo(-9.12575142e-8, 12);
    expect(f.r2).toBeCloseTo(0.9999257, 6);
    expect(f.residualSd!).toBeCloseTo(0.00287938, 6);
  });
});

describe('blank subtraction and replicates', () => {
  // Duplicates at 0 and 250; zero standards average 0.044 and are then left out of the fit.
  const raw: Point[] = [
    [0, 0.041], [0, 0.047], [125, 0.115], [250, 0.183], [250, 0.185], [500, 0.312],
    [750, 0.425], [1000, 0.533], [1500, 0.699], [2000, 0.834],
  ].map(([conc, abs]) => ({ conc, abs }));
  it('linear fit matches numpy on the averaged, blank-corrected points', () => {
    const f = fitStandards(raw, 'linear', true).fit!;
    expect(f.blank).toBeCloseTo(0.044, 12);
    expect(f.points).toHaveLength(7);
    expect(f.coeffs[0]).toBeCloseTo(0.06239567, 7);
    expect(f.coeffs[1]).toBeCloseTo(0.00038485, 8);
    expect(f.r2).toBeCloseTo(0.98392796, 6);
  });
  it('quadratic fit matches numpy', () => {
    const f = fitStandards(raw, 'quadratic', true).fit!;
    expect(f.coeffs[0]).toBeCloseTo(1.96261127e-3, 8);
    expect(f.coeffs[1]).toBeCloseTo(5.74352648e-4, 9);
    expect(f.coeffs[2]).toBeCloseTo(-9.06132207e-8, 12);
    expect(f.r2).toBeCloseTo(0.99990443, 6);
  });
  it('asks for a zero standard when asked to subtract one', () => {
    expect(fitStandards(std.slice(1), 'linear', true).error).toBeDefined();
  });
  it('subtracts the blank from an unknown too', () => {
    const f = fitStandards(raw, 'linear', true).fit!;
    // reading 0.5: corrected 0.456; numpy line inverse gives 1022.74 ug/mL
    expect(readUnknown(f, 0.5).conc!).toBeCloseTo(1022.7369, 2);
  });
});

describe('interpolation', () => {
  it('linear: absorbance 0.3 reads 642.09 (numpy line inverted)', () => {
    const f = fitStandards(std, 'linear', false).fit!;
    expect(readUnknown(f, 0.3).conc!).toBeCloseTo(642.0861, 2);
  });
  it('quadratic picks the root inside the standard range (numpy.roots: 1036.25 and 5275.6 for A = 0.5)', () => {
    const f = fitStandards(std, 'quadratic', false).fit!;
    expect(readUnknown(f, 0.5).conc!).toBeCloseTo(1036.2523, 2);
    expect(readUnknown(f, 0.2).conc!).toBeCloseTo(366.586, 2);
  });
  it('applies the dilution factor', () => {
    const f = fitStandards(std, 'linear', false).fit!;
    expect(readUnknown(f, 0.3, 10).concUndiluted!).toBeCloseTo(6420.861, 1);
  });
  it('flags readings outside the standards', () => {
    const f = fitStandards(std, 'quadratic', false).fit!;
    expect(readUnknown(f, 1.2).flag).toBeDefined();
    expect(readUnknown(f, 0.9).flag).toBe('above');
  });
  it('reports a curve that never reaches the absorbance', () => {
    const f = fitStandards(std, 'quadratic', false).fit!;
    expect(readUnknown(f, 5).flag).toBe('no-solution');
  });
});

describe('guards', () => {
  it('needs enough distinct concentrations', () => {
    expect(fitStandards([{ conc: 1, abs: 1 }], 'linear', false).error).toBeDefined();
    expect(fitStandards([{ conc: 1, abs: 1 }, { conc: 2, abs: 2 }], 'quadratic', false).error).toBeDefined();
  });
  it('warns when the fit has no spare degrees of freedom', () => {
    const f = fitStandards([{ conc: 1, abs: 1 }, { conc: 2, abs: 2.1 }, { conc: 3, abs: 2.9 }], 'quadratic', false).fit!;
    expect(f.warnings.length).toBe(1);
    expect(f.residualSd).toBeUndefined();
  });
  it('warns when the quadratic turns over inside the range', () => {
    const f = fitStandards([0, 1, 2, 3, 4, 5].map(c => ({ conc: c, abs: c * (6 - c) / 10 })), 'quadratic', false).fit!;
    expect(f.warnings.some(w => w.includes('turns over'))).toBe(true);
  });
});

describe('parseRows', () => {
  it('drops a bad row on its own without shifting the rest', () => {
    const r = parseRows('0\t0.04\n125, 0.1\nOVRFLW\t0.3\n500 0.31\n', 2);
    expect(r.rows).toEqual([[0, 0.04], [125, 0.1], [500, 0.31]]);
    expect(r.skipped).toEqual([3]);
  });
  it('allows an optional second column', () => {
    const r = parseRows('0.5\n0.6 10\n', 1, 2);
    expect(r.rows).toEqual([[0.5], [0.6, 10]]);
  });
});

describe('scale of the concentration units', () => {
  const pts = (k: number): Point[] => [0.1, 0.2, 0.4, 0.6, 0.8, 1].map(c => ({ conc: c * k, abs: 0.05 + 0.9 * c - 0.2 * c * c }));
  it.each(['linear', 'quadratic'] as const)('fits %s standards in mg/mL or in mol/L alike', model => {
    const ref = fitStandards(pts(1), model, false).fit!;
    for (const k of [1e-3, 1e-6, 1e3]) {
      const f = fitStandards(pts(k), model, false);
      expect(f.error).toBeUndefined();
      expect(f.fit!.r2).toBeCloseTo(ref.r2, 9);
      expect(f.fit!.coeffs[0]).toBeCloseTo(ref.coeffs[0], 9);
      expect(f.fit!.coeffs[1] * k).toBeCloseTo(ref.coeffs[1], 6);
    }
  });
});

describe('parseRows ambiguity', () => {
  it('reports a malformed extra column instead of reading the line as undiluted', () => {
    expect(parseRows('0.690 1:10\n0.5 4', 1, 2).skipped).toEqual([1]);
    expect(parseRows('0.690 1:10\n0.5 4', 1, 2).rows).toEqual([[0.5, 4]]);
  });
  it('reports a decimal comma instead of splitting it into two numbers', () => {
    expect(parseRows('0,115\n0.2 5', 1, 2).skipped).toEqual([1]);
  });
  it('reports a line with more columns than allowed', () => {
    expect(parseRows('125 0.1 7', 2).skipped).toEqual([1]);
  });
});
