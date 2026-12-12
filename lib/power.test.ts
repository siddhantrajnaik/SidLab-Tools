import { describe, it, expect } from 'vitest';
import { sampleSize, powerExact, powerNormal, normQuantile, tQuantile, cohenD } from './power';

// Reference values computed with scipy 1.x / statsmodels (TTestIndPower, TTestPower) and
// Cohen (1988) Table 2.4.1, which lists 64 per group for d = 0.5 and 26 for d = 0.8
// (two-sided α = 0.05, power 0.80).
describe('quantiles', () => {
  it('matches scipy.stats', () => {
    expect(normQuantile(0.975)).toBeCloseTo(1.959963984540054, 9);
    expect(normQuantile(0.8)).toBeCloseTo(0.8416212335729143, 9);
    expect(tQuantile(0.975, 10)).toBeCloseTo(2.228138851986274, 8);
    expect(tQuantile(0.975, 2)).toBeCloseTo(4.302652729749462, 8);
  });
});

describe('two-sample sample size', () => {
  const n = (d: number, a: number, p: number) => sampleSize('two-sample', d, a, p, 'two-sided') as any;
  it('Cohen Table 2.4.1', () => {
    expect(n(0.5, 0.05, 0.8).nExact).toBe(64);
    expect(n(0.8, 0.05, 0.8).nExact).toBe(26);
  });
  it('exact n matches statsmodels', () => {
    expect(n(0.2, 0.05, 0.8).nExact).toBe(394);
    expect(n(0.5, 0.05, 0.9).nExact).toBe(86);
    expect(n(0.5, 0.01, 0.8).nExact).toBe(96);
    expect(n(1.0, 0.05, 0.8).nExact).toBe(17);
    expect(n(1.0, 0.05, 0.9).nExact).toBe(23);
  });
  it('normal approximation, unrounded then rounded up', () => {
    expect(n(0.5, 0.05, 0.8).nNormalRaw).toBeCloseTo(62.79103787479271, 6);
    expect(n(0.5, 0.05, 0.8).nNormal).toBe(63);
    expect(n(0.2, 0.05, 0.8).nNormal).toBe(393);
    expect(n(1.0, 0.01, 0.8).nNormal).toBe(24);
  });
  it('exact power at a given n matches statsmodels', () => {
    expect(powerExact('two-sample', 30, 0.5, 0.05, 'two-sided')).toBeCloseTo(0.4778965207601643, 6);
    expect(powerExact('two-sample', 30, 0.5, 0.05, 'one-sided')).toBeCloseTo(0.606025327886786, 6);
  });
  it('one-sided needs fewer', () => {
    expect((sampleSize('two-sample', 0.5, 0.05, 0.8, 'one-sided') as any).nExact).toBe(51);
  });
});

describe('paired / one-sample', () => {
  it('matches statsmodels TTestPower', () => {
    expect((sampleSize('paired', 0.5, 0.05, 0.8, 'two-sided') as any).nExact).toBe(34);
    expect(powerExact('paired', 30, 0.5, 0.05, 'two-sided')).toBeCloseTo(0.75396471574379, 6);
  });
});

describe('edge cases', () => {
  it('rejects bad input', () => {
    expect(sampleSize('two-sample', 0, 0.05, 0.8, 'two-sided')).toHaveProperty('error');
    expect(sampleSize('two-sample', 0.5, 1.2, 0.8, 'two-sided')).toHaveProperty('error');
    expect(sampleSize('two-sample', 0.5, 0.05, 1, 'two-sided')).toHaveProperty('error');
  });
  it('power at the normal-approximation n is slightly under target', () => {
    const r = sampleSize('two-sample', 0.5, 0.05, 0.8, 'two-sided') as any;
    expect(r.powerAtNormal).toBeLessThan(0.8);
    expect(r.powerAtExact).toBeGreaterThanOrEqual(0.8);
  });
  it('normal power with huge n tends to 1', () => {
    expect(powerNormal('two-sample', 1000, 0.5, 0.05, 'two-sided')).toBeGreaterThan(0.999);
  });
  it('cohenD', () => {
    expect(cohenD(10, 20)).toBe(0.5);
    expect(cohenD(10, 0)).toBeNaN();
  });
});
