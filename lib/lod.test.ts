import { describe, it, expect } from 'vitest';
import { linearFit, limits, lodFromCurve } from './lod';

// Reference values from scipy.stats.linregress on
// x = 0,1,2,4,8,16 and y = 0.02,0.51,1.04,1.97,4.1,8.05;
// ICH Q2(R1) 6.3 / 7.3: DL = 3.3σ/S, QL = 10σ/S.
const X = '0\n1\n2\n4\n8\n16', Y = '0.02\n0.51\n1.04\n1.97\n4.1\n8.05';

describe('linearFit', () => {
  it('matches scipy', () => {
    const f = linearFit([0, 1, 2, 4, 8, 16], [0.02, 0.51, 1.04, 1.97, 4.1, 8.05]) as any;
    expect(f.slope).toBeCloseTo(0.5032534562211983, 12);
    expect(f.intercept).toBeCloseTo(0.014857142857142236, 12);
    expect(f.interceptSe).toBeCloseTo(0.02438696702403264, 12);
    expect(f.residualSd).toBeCloseTo(0.043500622380207646, 12);
  });
  it('rejects too few or degenerate points', () => {
    expect(linearFit([1, 2], [1, 2])).toHaveProperty('error');
    expect(linearFit([1, 1, 1], [1, 2, 3])).toHaveProperty('error');
  });
});

describe('ICH Q2(R1) limits', () => {
  it('factors 3.3 and 10', () => {
    expect(limits(0.1, 2)).toEqual({ dl: 3.3 * 0.1 / 2, ql: 10 * 0.1 / 2 });
  });
  it('residual SD', () => {
    const r = lodFromCurve(X, Y, 'residual') as any;
    expect(r.dl).toBeCloseTo(0.2852480237941751, 10);
    expect(r.ql).toBeCloseTo(0.8643879508914396, 10);
  });
  it('intercept SE', () => {
    expect((lodFromCurve(X, Y, 'intercept') as any).dl).toBeCloseTo(0.15991343960871898, 10);
  });
  it('blank SD', () => {
    const r = lodFromCurve(X, Y, 'blank', '0.01\n0.03\n0.02\n0.04\n0.02') as any;
    expect(r.sigma).toBeCloseTo(0.011401754250991379, 12);
    expect(r.dl).toBeCloseTo(3.3 * 0.011401754250991379 / 0.5032534562211983, 10);
  });
  it('a bad row drops its own row', () => {
    const r = lodFromCurve('0\n1\n2\n3\n4\n8\n16', '0.02\n0.51\nx\n1.04\n1.97\n4.1\n8.05', 'residual') as any;
    expect(r.dropped).toBe(1);
    expect(r.fit.n).toBe(6);
    expect(r.dl).toBeGreaterThan(0);
  });
  it('flat or falling curve is an error', () => {
    expect(lodFromCurve('0\n1\n2', '3\n2\n1', 'residual')).toHaveProperty('error');
  });
});
