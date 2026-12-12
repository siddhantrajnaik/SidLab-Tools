import { describe, it, expect } from 'vitest';
import { reedMuench, spearmanKarber, titerPerMl, PFU_PER_TCID50 } from './tcid50';

// Worked example: Ramakrishnan MA, World J Virol 2016;5(2):85-86 (Tables 1-2), 10 animals per dilution.
const died = [10, 10, 10, 10, 10, 6, 1];
const rows = died.map((p, i) => ({ logDilution: -(i + 1), positive: p, total: 10 }));

describe('Reed-Muench', () => {
  it('cumulates as in the published table', () => {
    const r = reedMuench(rows)!;
    expect(r.rows.map(x => x.cumPositive)).toEqual([57, 47, 37, 27, 17, 7, 1]);
    expect(r.rows.map(x => x.cumNegative)).toEqual([0, 0, 0, 0, 0, 4, 13]);
    expect(r.rows.slice(0, 5).map(x => x.percent)).toEqual([100, 100, 100, 100, 100]);
    expect(r.rows[5].percent).toBeCloseTo(63.636363, 5); // table prints 63
    expect(r.rows[6].percent).toBeCloseTo(7.142857, 5); // table prints 7
  });
  it('gives 10^-6.24 unrounded; the published 10^-6.23 uses whole-number percentages', () => {
    const r = reedMuench(rows)!;
    // hand: (63.636 - 50) / (63.636 - 7.143) = 0.24138
    expect(r.proportionateDistance).toBeCloseTo(0.2413793, 6);
    expect(r.logEndpoint).toBeCloseTo(-6.2413793, 6);
    // the paper's own arithmetic, (63 - 50)/(63 - 7):
    expect((63 - 50) / (63 - 7)).toBeCloseTo(0.23, 2);
    expect(Math.abs(r.logEndpoint - -6.23)).toBeLessThan(0.02);
  });
  it('is independent of the order the rows are given', () => {
    expect(reedMuench([...rows].reverse())!.logEndpoint).toBeCloseTo(reedMuench(rows)!.logEndpoint, 12);
  });
  it('returns null when no pair of dilutions brackets 50%', () => {
    expect(reedMuench(rows.map(r => ({ ...r, positive: 10 })))).toBeNull();
    expect(reedMuench(rows.map(r => ({ ...r, positive: 0 })))).toBeNull();
  });
  it('rejects counts larger than the wells inoculated', () => {
    expect(reedMuench([{ logDilution: -1, positive: 11, total: 10 }, { logDilution: -2, positive: 0, total: 10 }])).toBeNull();
  });
});

describe('Spearman-Kärber', () => {
  it('matches the published example, 10^-6.2', () => {
    const r = spearmanKarber(rows)!;
    expect(r.sumProportions).toBeCloseTo(5.7, 12);
    expect(r.logEndpoint).toBeCloseTo(-6.2, 12); // -(5 - 1/2 + 17/10)
  });
  it('reports that the series is not bracketed when the last dilution is still positive', () => {
    expect(spearmanKarber(rows)!.bracketed).toBe(false);
    const closed = [...died.slice(0, 7)].map((p, i) => ({ logDilution: -(i + 1), positive: i === 6 ? 0 : p, total: 10 }));
    expect(spearmanKarber(closed)!.bracketed).toBe(true);
  });
  it('handles a half-log step (d = 0.5)', () => {
    // all positive, 5/6, 3/6, 1/6, 0 at -1, -1.5, -2, -2.5 ... hand value: 1 - 0.25 + 0.5*(1+... )
    const r = [1, 1, 0.5, 0].map((p, i) => ({ logDilution: -(1 + 0.5 * i), positive: p * 10, total: 10 }));
    // x0 = 1, d = 0.5, sum = 2.5 -> -(1 - 0.25 + 1.25) = -2
    expect(spearmanKarber(r)!.logEndpoint).toBeCloseTo(-2, 12);
  });
  it('rejects unequal dilution steps', () => {
    expect(spearmanKarber([{ logDilution: -1, positive: 10, total: 10 }, { logDilution: -2, positive: 5, total: 10 }, { logDilution: -4, positive: 0, total: 10 }])).toBeNull();
  });
});

describe('titer and conversion', () => {
  it('10^-6.23 per 0.1 mL is 10^7.23 per mL', () => {
    expect(titerPerMl(-6.23, 0.1)).toBeCloseTo(Math.pow(10, 7.23), 0);
  });
  it('PFU per TCID50 factors are ln 2 and exp(-Euler gamma)', () => {
    expect(PFU_PER_TCID50.poisson).toBeCloseTo(0.693147, 6);
    expect(PFU_PER_TCID50.spearmanKarber).toBeCloseTo(0.561459, 6);
  });
});
