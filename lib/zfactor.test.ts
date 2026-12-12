import { describe, it, expect } from 'vitest';
import { summarize, zPrime, zBand, parseReplicates } from './zfactor';

// Reference values computed independently with numpy (ddof = 1).
describe('summarize', () => {
  it('mean, SD, SEM, CV', () => {
    const s = summarize([1.1, 1.3, 1.2])!;
    expect(s.mean).toBeCloseTo(1.2, 12);
    expect(s.sd).toBeCloseTo(0.1, 12);
    expect(s.sem).toBeCloseTo(0.05773502691896257, 12);
    expect(s.cv).toBeCloseTo(100 * 0.1 / 1.2, 10);
  });
  it('one value has no SD', () => {
    expect(summarize([5])!.sd).toBeNaN();
    expect(summarize([])).toBeNull();
  });
  it('zero mean gives no CV', () => {
    expect(summarize([-1, 1])!.cv).toBeNull();
  });
});

describe("Z'-factor", () => {
  it('Zhang 1999 definition on a worked case', () => {
    const r = zPrime([100, 102, 98, 101, 99], [10, 12, 9, 11, 8]) as any;
    expect(r.positive.sd).toBeCloseTo(1.5811388300841898, 12);
    expect(r.zPrime).toBeCloseTo(0.894590744661054, 12);
    expect(r.signalToBackground).toBeCloseTo(10, 12);
    expect(r.band).toBe('excellent');
  });
  it('overlapping controls give a large negative value', () => {
    const r = zPrime([5, 9, 1], [4, 8, 2]) as any;
    expect(r.zPrime).toBeCloseTo(-62.49545416973509, 9);
    expect(r.band).toBe('overlap');
  });
  it('is symmetric in the two controls', () => {
    const a = zPrime([10, 11, 12], [1, 2, 3]) as any, b = zPrime([1, 2, 3], [10, 11, 12]) as any;
    expect(a.zPrime).toBeCloseTo(b.zPrime, 12);
  });
  it('errors', () => {
    expect(zPrime([1], [2, 3])).toHaveProperty('error');
    expect(zPrime([1, 2], [1, 2])).toHaveProperty('error');
    expect(zPrime([], [1, 2])).toHaveProperty('error');
  });
  it('bands', () => {
    expect(zBand(1)).toBe('ideal');
    expect(zBand(0.5)).toBe('excellent');
    expect(zBand(0.4999)).toBe('marginal');
    expect(zBand(0)).toBe('yes/no');
    expect(zBand(-0.1)).toBe('overlap');
  });
});

describe('paste parsing', () => {
  it('skips a header and a non-numeric cell, and counts it', () => {
    const r = parseReplicates('Signal\n100\nOVRFLW\n102\n98');
    expect(r.values).toEqual([100, 102, 98]);
    expect(r.skipped).toBe(1);
  });
});
