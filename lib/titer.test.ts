import { describe, it, expect } from 'vitest';
import { plaqueTiter, stockTiter, meanTiter, virusVolumeMl, poissonFractions } from './titer';

describe('plaque titer', () => {
  it('42, 38, 47 plaques at 10^-5 with 0.1 mL is 4.2333e7 PFU/mL', () => {
    // hand: mean 42.333 / (1e-5 x 0.1) = 4.2333e7
    const r = plaqueTiter({ logDilution: -5, counts: [42, 38, 47], volumeMl: 0.1 })!;
    expect(r.pfuPerMl).toBeCloseTo(42333333.33, 0);
    expect(r.totalPlaques).toBe(127);
    expect(r.relativeError).toBeCloseTo(1 / Math.sqrt(127), 12);
  });
  it('a single plaque on one well of 1 mL at 10^0 is 1 PFU/mL', () => {
    expect(plaqueTiter({ logDilution: 0, counts: [1], volumeMl: 1 })!.pfuPerMl).toBe(1);
  });
  it('zero plaques give a titer of 0 and no error estimate', () => {
    const r = plaqueTiter({ logDilution: -3, counts: [0, 0], volumeMl: 0.1 })!;
    expect(r.pfuPerMl).toBe(0);
    expect(r.relativeError).toBeNull();
  });
  it('rejects a missing volume', () => {
    expect(plaqueTiter({ logDilution: -3, counts: [5], volumeMl: 0 })).toBeNull();
  });
  it('averages row titers', () => {
    expect(meanTiter([4e7, 6e7])).toBe(5e7);
    expect(meanTiter([])).toBeNull();
  });
});

describe('MOI', () => {
  it('1e6 cells at MOI 0.1 from a 2e7 PFU/mL stock needs 0.005 mL', () => {
    expect(virusVolumeMl(0.1, 1e6, 2e7)).toBeCloseTo(0.005, 12);
  });
  it('is NaN without a titer', () => {
    expect(virusVolumeMl(1, 1e6, 0)).toBeNaN();
  });
  it('Poisson fractions: MOI 5 infects 99.326%, MOI 0.1 has 0.4679% with two or more', () => {
    expect(poissonFractions(5).atLeast1).toBeCloseTo(0.9932620530009145, 12);
    expect(poissonFractions(0.1).atLeast2).toBeCloseTo(0.004678840160444522, 12);
  });
});

describe('stock titer across dilutions', () => {
  it('leaves out a dilution with no plaques instead of averaging in a zero', () => {
    // 10^-5: 42, 38, 47 -> 4.233e7 PFU/mL at 0.1 mL. 10^-7: no plaques (over-diluted).
    // Averaging the zero in halved the stock titer and doubled the virus volume for an MOI.
    const a = plaqueTiter({ logDilution: -5, counts: [42, 38, 47], volumeMl: 0.1 })!;
    const b = plaqueTiter({ logDilution: -7, counts: [0, 0, 0], volumeMl: 0.1 })!;
    expect(stockTiter([a, b])).toBeCloseTo(a.pfuPerMl, 6);
    expect(stockTiter([b])).toBeNull();
    expect(stockTiter([])).toBeNull();
  });
});
