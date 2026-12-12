import { describe, it, expect } from 'vitest';
import { fit4PL, logistic4, concentrationAtResponse, ic50InRange } from './ic50';

// Reference values: scipy.optimize.curve_fit (python 3.13, scipy) on these data,
// model y = b + (t-b)/(1+10^((l-x)h)), x = log10(conc in µM); t critical 2.4469118511449786 (df 6).
const conc = [0.001, 0.003, 0.01, 0.03, 0.1, 0.3, 1, 3, 10, 30];
const x = conc.map(Math.log10);
const yFall = [98.5, 101.2, 96.8, 90.1, 71.3, 44.9, 20.7, 8.8, 4.1, 2.6];
const yRise = [1.2, 1.9, 3.8, 10.5, 28, 61, 84, 95, 98, 101.5];

describe('4PL model', () => {
  it('equals the midpoint of the plateaus at the IC50', () => {
    expect(logistic4(-1, { bottom: 10, top: 90, logIC50: -1, hill: -1.3 })).toBeCloseTo(50, 12);
  });
  it('is Bottom far below the IC50 for a rising curve and Top for a falling one', () => {
    expect(logistic4(-9, { bottom: 5, top: 95, logIC50: 0, hill: 1 })).toBeCloseTo(5, 6);
    expect(logistic4(-9, { bottom: 5, top: 95, logIC50: 0, hill: -1 })).toBeCloseTo(95, 6);
  });
});

describe('fit4PL against scipy', () => {
  it('falling curve: four free parameters and their standard errors', () => {
    const f = fit4PL(x, yFall)!;
    expect(f.params.bottom).toBeCloseTo(2.0420372685966646, 4);
    expect(f.params.top).toBeCloseTo(100.61940961052638, 4);
    expect(f.params.logIC50).toBeCloseTo(-0.6304918963282459, 6);
    expect(f.params.hill).toBeCloseTo(-1.0209774571313597, 5);
    expect(f.se.bottom).toBeCloseTo(0.8106854073521877, 4);
    expect(f.se.top).toBeCloseTo(0.7151705362766749, 4);
    expect(f.se.logIC50).toBeCloseTo(0.016781230961767243, 6);
    expect(f.se.hill).toBeCloseTo(0.03782373985827494, 5);
    expect(f.ssr).toBeCloseTo(6.347013965363283, 5);
    expect(f.ic50).toBeCloseTo(0.23415751671347781, 6);
    expect(f.df).toBe(6);
  });

  it('IC50 interval is 10^(logIC50 ± t·SE)', () => {
    const f = fit4PL(x, yFall)!;
    const t = 2.4469118511449786;
    expect(f.ic50CI[0]).toBeCloseTo(Math.pow(10, -0.6304918963282459 - t * 0.016781230961767243), 6);
    expect(f.ic50CI[1]).toBeCloseTo(Math.pow(10, -0.6304918963282459 + t * 0.016781230961767243), 6);
  });

  it('fixed Bottom = 0 and Top = 100', () => {
    const f = fit4PL(x, yFall, { bottom: 0, top: 100 })!;
    expect(f.params.logIC50).toBeCloseTo(-0.5955596220985194, 6);
    expect(f.params.hill).toBeCloseTo(-0.9873891952246324, 5);
    expect(f.se.logIC50).toBeCloseTo(0.015891948925130746, 6);
    expect(f.se.hill).toBeCloseTo(0.03157211920151419, 5);
    expect(f.ssr).toBeCloseTo(15.338865788912809, 5);
    expect(f.df).toBe(8);
  });

  it('rising curve', () => {
    const f = fit4PL(x, yRise)!;
    expect(f.params.bottom).toBeCloseTo(1.0277906837728565, 4);
    expect(f.params.top).toBeCloseTo(100.17166175291375, 4);
    expect(f.params.logIC50).toBeCloseTo(-0.6548934059076092, 6);
    expect(f.params.hill).toBeCloseTo(1.1470497386471747, 5);
    expect(f.se.logIC50).toBeCloseTo(0.01969637725057586, 6);
  });

  it('recovers exact parameters from noise-free data', () => {
    const p = { bottom: 3, top: 120, logIC50: 1.2, hill: -1.7 };
    const xs = [-1, 0, 0.5, 1, 1.5, 2, 3, 4];
    const f = fit4PL(xs, xs.map(v => logistic4(v, p)))!;
    expect(f.params.logIC50).toBeCloseTo(1.2, 8);
    expect(f.params.hill).toBeCloseTo(-1.7, 6);
  });

  it('needs enough distinct points', () => {
    expect(fit4PL([0, 1, 2], [1, 2, 3])).toBeNull();
  });
});

describe('absolute IC50', () => {
  it('is the concentration at 50 on the control scale, and equals the relative IC50 when plateaus are 0 and 100', () => {
    const p = { bottom: 0, top: 100, logIC50: -0.6, hill: -1 };
    expect(concentrationAtResponse(p, 50)!).toBeCloseTo(Math.pow(10, -0.6), 10);
  });
  it('differs from the relative IC50 when Bottom is above 0', () => {
    // Hand check: bottom 20, top 100, logIC50 0, hill -1. y = 50 needs 10^((0-x)(-1)) = 10^x = (100-50)/(50-20) = 5/3.
    const p = { bottom: 20, top: 100, logIC50: 0, hill: -1 };
    const c = concentrationAtResponse(p, 50)!;
    expect(logistic4(Math.log10(c), p)).toBeCloseTo(50, 10);
    expect(c).toBeCloseTo(5 / 3, 10);
  });
  it('is null outside the plateaus', () => {
    expect(concentrationAtResponse({ bottom: 20, top: 100, logIC50: 0, hill: -1 }, 10)).toBeNull();
  });
});

describe('range check', () => {
  it('flags an IC50 outside the tested concentrations', () => {
    expect(ic50InRange(x, -0.63)).toBe(true);
    expect(ic50InRange(x, 2)).toBe(false);
  });
});
