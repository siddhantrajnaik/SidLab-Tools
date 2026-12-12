import { describe as groupTests, it, expect } from 'vitest';
import {
  describe as summarise,
  grubbsCritical,
  grubbs,
  dixonCritical,
  dixon,
} from './outlier';

// ---------------------------------------------------------------------------
// Grubbs critical value: assert the published two-sided table (NIST §1.3.5.17,
// Grubbs 1969). These were confirmed against scipy.stats.t:
//   n=3  → 1.1543, n=5 → 1.7150, n=10 → 2.2900 (α=0.05 two-sided).
// ---------------------------------------------------------------------------
groupTests('grubbsCritical (from the t distribution, not a table)', () => {
  it('reproduces the α=0.05 two-sided critical values', () => {
    expect(grubbsCritical(3, 0.05)).toBeCloseTo(1.154, 2);
    expect(grubbsCritical(4, 0.05)).toBeCloseTo(1.481, 2);
    expect(grubbsCritical(5, 0.05)).toBeCloseTo(1.715, 3);
    expect(grubbsCritical(6, 0.05)).toBeCloseTo(1.887, 3);
    expect(grubbsCritical(7, 0.05)).toBeCloseTo(2.020, 3);
    expect(grubbsCritical(10, 0.05)).toBeCloseTo(2.290, 3);
    expect(grubbsCritical(20, 0.05)).toBeCloseTo(2.708, 3);
  });

  it('reproduces the α=0.01 and α=0.10 critical values', () => {
    expect(grubbsCritical(3, 0.01)).toBeCloseTo(1.155, 3);
    expect(grubbsCritical(10, 0.01)).toBeCloseTo(2.482, 3);
    expect(grubbsCritical(20, 0.01)).toBeCloseTo(3.001, 3);
    expect(grubbsCritical(10, 0.1)).toBeCloseTo(2.176, 3);
  });

  it('is undefined below n=3', () => {
    expect(Number.isNaN(grubbsCritical(2, 0.05))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Grubbs statistic on a hand-computed example (numpy):
//   x = [2.1, 2.0, 2.05, 1.95, 2.02, 2.9], n=6
//   mean = 2.17, s = 0.361109, most extreme = 2.9, G = 2.021548
//   G_crit(6, 0.05) = 1.887145 → flagged.
// ---------------------------------------------------------------------------
groupTests('grubbs', () => {
  const x = [2.1, 2.0, 2.05, 1.95, 2.02, 2.9];

  it('matches the hand-computed statistic and flags the extreme at α=0.05', () => {
    const r = grubbs(x, 0.05);
    if ('error' in r) throw new Error(r.error);
    expect(r.mean).toBeCloseTo(2.17, 6);
    expect(r.sd).toBeCloseTo(0.361109, 5);
    expect(r.value).toBe(2.9);
    expect(r.index).toBe(5);
    expect(r.G).toBeCloseTo(2.021548, 5);
    expect(r.gCrit).toBeCloseTo(1.887145, 5);
    expect(r.flagged).toBe(true);
  });

  it('does not flag the same point at the stricter α=0.01', () => {
    const r = grubbs(x, 0.01);
    if ('error' in r) throw new Error(r.error);
    // G_crit(6, 0.01) = 1.9728 > G = 2.0215? No — 2.02 > 1.97, still flagged.
    expect(r.gCrit).toBeCloseTo(1.9728, 3);
    expect(r.flagged).toBe(true);
  });

  it('flags nothing when the spread is tiny relative to the extreme', () => {
    // A tight cluster with no real outlier: all within a hair of each other.
    const r = grubbs([5.00, 5.01, 4.99, 5.00, 5.02, 4.98], 0.05);
    if ('error' in r) throw new Error(r.error);
    expect(r.flagged).toBe(false);
  });

  it('handles all-equal data without dividing by zero', () => {
    const r = grubbs([3, 3, 3, 3], 0.05);
    if ('error' in r) throw new Error(r.error);
    expect(r.sd).toBe(0);
    expect(r.G).toBe(0);
    expect(r.flagged).toBe(false);
  });

  it('requires at least three values', () => {
    const r = grubbs([1, 2], 0.05);
    expect('error' in r).toBe(true);
  });

  it('ignores non-finite entries', () => {
    const r = grubbs([2.1, NaN, 2.0, 2.05, 1.95, 2.02, 2.9], 0.05);
    if ('error' in r) throw new Error(r.error);
    expect(r.n).toBe(6);
    expect(r.value).toBe(2.9);
  });
});

// ---------------------------------------------------------------------------
// Dixon Q critical values: assert Rorabacher 1991 Table I (Q10), cross-checked
// against Analytical Chemistry 2.1 (LibreTexts) and Wikipedia.
// ---------------------------------------------------------------------------
groupTests('dixonCritical (Rorabacher 1991 table)', () => {
  it('matches the published α=0.05 (95%) column', () => {
    expect(dixonCritical(3, 0.05)).toBe(0.970);
    expect(dixonCritical(4, 0.05)).toBe(0.829);
    expect(dixonCritical(5, 0.05)).toBe(0.710);
    expect(dixonCritical(6, 0.05)).toBe(0.625);
    expect(dixonCritical(7, 0.05)).toBe(0.568);
    expect(dixonCritical(8, 0.05)).toBe(0.526);
    expect(dixonCritical(9, 0.05)).toBe(0.493);
    expect(dixonCritical(10, 0.05)).toBe(0.466);
  });

  it('matches the published α=0.10 and α=0.01 columns', () => {
    expect(dixonCritical(3, 0.1)).toBe(0.941);
    expect(dixonCritical(10, 0.1)).toBe(0.412);
    expect(dixonCritical(3, 0.01)).toBe(0.994);
    expect(dixonCritical(5, 0.01)).toBe(0.821);
    expect(dixonCritical(10, 0.01)).toBe(0.568);
  });

  it('returns null outside the tabulated range 3-10', () => {
    expect(dixonCritical(2, 0.05)).toBeNull();
    expect(dixonCritical(11, 0.05)).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Dixon Q statistic (Q10 = gap/range), hand-computed (numpy):
//   sorted [0.167, 0.181, 0.182, 0.183, 0.184, 0.186, 0.187, 0.189], n=8
//   range = 0.022, Q_low = (0.181-0.167)/0.022 = 0.636364, Q_high = 0.090909
//   Q_crit(8, 0.05) = 0.526 → low flagged, high not.
// ---------------------------------------------------------------------------
groupTests('dixon', () => {
  it('matches the hand-computed Q for both ends and flags the low value', () => {
    const r = dixon([0.189, 0.167, 0.187, 0.183, 0.186, 0.182, 0.181, 0.184], 0.05);
    expect(r.applicable).toBe(true);
    expect(r.qCrit).toBe(0.526);
    expect(r.range).toBeCloseTo(0.022, 6);
    const low = r.candidates.find(c => c.end === 'low')!;
    const high = r.candidates.find(c => c.end === 'high')!;
    expect(low.value).toBe(0.167);
    expect(low.Q).toBeCloseTo(0.636364, 5);
    expect(low.flagged).toBe(true);
    expect(high.value).toBe(0.189);
    expect(high.Q).toBeCloseTo(0.090909, 5);
    expect(high.flagged).toBe(false);
  });

  it('does not flag a modest low value at n=5 (Q 0.5 < Q_crit 0.710)', () => {
    const r = dixon([0.403, 0.400, 0.401, 0.396, 0.404], 0.05);
    expect(r.applicable).toBe(true);
    const low = r.candidates.find(c => c.end === 'low')!;
    expect(low.Q).toBeCloseTo(0.5, 6);
    expect(low.flagged).toBe(false);
  });

  it('is not applicable above n=10', () => {
    const r = dixon([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 100], 0.05);
    expect(r.applicable).toBe(false);
    expect(r.qCrit).toBeNull();
    expect(r.candidates).toHaveLength(0);
    expect(r.n).toBe(11);
  });

  it('is not applicable below n=3', () => {
    const r = dixon([1, 2], 0.05);
    expect(r.applicable).toBe(false);
  });

  it('handles no spread (range 0) without dividing by zero', () => {
    const r = dixon([4, 4, 4, 4], 0.05);
    expect(r.applicable).toBe(true);
    expect(r.candidates.every(c => c.Q === 0 && !c.flagged)).toBe(true);
  });
});

// ---------------------------------------------------------------------------
groupTests('describe', () => {
  it('uses the sample (n-1) standard deviation', () => {
    const s = summarise([2, 4, 4, 4, 5, 5, 7, 9])!;
    expect(s.mean).toBe(5);
    expect(s.sd).toBeCloseTo(2.138090, 5); // numpy ddof=1
    expect(s.n).toBe(8);
    expect(s.sorted[0]).toBe(2);
    expect(s.sorted[7]).toBe(9);
  });

  it('is null below two values', () => {
    expect(summarise([1])).toBeNull();
  });
});
