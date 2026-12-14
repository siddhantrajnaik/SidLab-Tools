import { describe, it, expect } from 'vitest';
import { ionicStrength, daviesGamma, daviesLog10Gamma, ionsFromSalts, SALTS, DAVIES_A_25C } from './ionic';

describe('ionic strength I = ½ Σ c z²', () => {
  it('a 1:1 salt has I equal to its concentration', () => {
    expect(ionicStrength(ionsFromSalts([{ saltId: 'NaCl', conc: 0.15 }]))).toBeCloseTo(0.15, 12);
  });
  it('a 2:1 salt has I = 3c (0.1 M Na2SO4 and 0.1 M CaCl2 both give 0.3)', () => {
    expect(ionicStrength(ionsFromSalts([{ saltId: 'Na2SO4', conc: 0.1 }]))).toBeCloseTo(0.3, 12);
    expect(ionicStrength(ionsFromSalts([{ saltId: 'CaCl2', conc: 0.1 }]))).toBeCloseTo(0.3, 12);
  });
  it('a 2:2 salt has I = 4c (0.1 M MgSO4 gives 0.4)', () => {
    expect(ionicStrength(ionsFromSalts([{ saltId: 'MgSO4', conc: 0.1 }]))).toBeCloseTo(0.4, 12);
  });
  it('mixtures add: 0.1 M NaCl + 0.01 M MgCl2 = 0.1 + 0.03', () => {
    const I = ionicStrength(ionsFromSalts([{ saltId: 'NaCl', conc: 0.1 }, { saltId: 'MgCl2', conc: 0.01 }]));
    expect(I).toBeCloseTo(0.13, 12);
  });
  it('every salt in the table is electroneutral', () => {
    for (const s of SALTS) expect(s.ions.reduce((a, i) => a + i.count * i.charge, 0)).toBe(0);
  });
  it('ignores blank or zero rows', () => {
    expect(ionsFromSalts([{ saltId: 'NaCl', conc: 0 }, { saltId: 'nope', conc: 1 }])).toEqual([]);
  });
});

describe('Davies equation, A = 0.509', () => {
  it('uses the 25 °C limiting-law slope', () => {
    expect(DAVIES_A_25C).toBe(0.509);
  });
  // Hand values (python3): 10^(-0.509 z² (√I/(1+√I) − 0.3 I))
  it('γ(z=1) at I = 0.1 is 0.7816, close to measured NaCl γ± = 0.778 at 0.1 m (Robinson & Stokes, Electrolyte Solutions, App. 8.10)', () => {
    expect(daviesGamma(1, 0.1)).toBeCloseTo(0.78159, 4);
    expect(Math.abs(daviesGamma(1, 0.1) - 0.778) / 0.778).toBeLessThan(0.02);
  });
  it('γ(z=2) at I = 0.1 is 0.3732; γ(z=1) at I = 0.01 is 0.9021; γ(z=2) at 0.01 is 0.6622', () => {
    expect(daviesGamma(2, 0.1)).toBeCloseTo(0.37319, 4);
    expect(daviesGamma(1, 0.01)).toBeCloseTo(0.90210, 4);
    expect(daviesGamma(2, 0.01)).toBeCloseTo(0.66224, 4);
  });
  it('γ is 1 at infinite dilution and scales with z² in the exponent', () => {
    expect(daviesGamma(1, 0)).toBe(1);
    expect(daviesLog10Gamma(2, 0.05)).toBeCloseTo(4 * daviesLog10Gamma(1, 0.05), 12);
  });
  it('is NaN for a negative ionic strength', () => {
    expect(daviesGamma(1, -0.1)).toBeNaN();
  });
});
