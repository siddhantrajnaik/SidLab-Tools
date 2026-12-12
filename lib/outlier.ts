/**
 * Outlier tests for a small set of replicate measurements: Grubbs' test (single
 * most-extreme value, two-sided) and Dixon's Q test (gap/range).
 *
 * These tests decide whether ONE suspect value is far enough from the rest to be called
 * an outlier at a chosen significance level. They assume the underlying data are normally
 * distributed, and they are not a licence to prune data until it looks tidy: a value
 * should be investigated for an assignable cause (a transcription slip, a bubble, a
 * mis-pipette) before it is discarded, and repeated application to the same set inflates
 * the false-rejection rate. ISO 5725-2 and the NIST handbook both treat a flag as a prompt
 * to look, not an instruction to delete.
 *
 * Sources:
 *  - Grubbs, F. E. "Procedures for Detecting Outlying Observations in Samples,"
 *    Technometrics 1969;11:1-21, doi:10.1080/00401706.1969.10490657. Defines the two-sided
 *    statistic G = max|x_i − x̄| / s.
 *  - NIST/SEMATECH e-Handbook of Statistical Methods, §1.3.5.17 "Grubbs' Test for Outliers",
 *    https://www.itl.nist.gov/div898/handbook/eda/section3/eda35h1.htm. Gives the critical
 *    value from the t distribution, so no table is hard-coded:
 *      G_crit = ((n−1)/√n) · √( t² / (n−2 + t²) )
 *    where t is the upper α/(2n) critical value of Student's t with n−2 degrees of freedom.
 *    (This is the two-sided form; the one-sided form uses α/n.)
 *  - Dixon, W. J. "Processing Data for Outliers," Biometrics 1953;9:74-89 (ratios defined in
 *    Dixon, Ann. Math. Stat. 1951;22:68-78).
 *  - Rorabacher, D. B. "Statistical Treatment for Rejection of Deviant Values: Critical
 *    Values of Dixon's 'Q' Parameter and Related Subrange Ratios at the 95% Confidence
 *    Level," Anal. Chem. 1991;63:139-146, doi:10.1021/ac00002a010. Source of the Q critical
 *    values below.
 *
 * The Grubbs critical value reproduces the published table exactly (n=3 → 1.154,
 * n=5 → 1.715, n=10 → 2.290 at α=0.05 two-sided), confirmed against scipy.stats.t.
 */

import { tQuantile } from './power';

export type Alpha = 0.1 | 0.05 | 0.01;
export const ALPHAS: Alpha[] = [0.1, 0.05, 0.01];

export interface Stats {
  n: number;
  /** Arithmetic mean. */
  mean: number;
  /** Sample standard deviation (n−1 denominator). */
  sd: number;
  min: number;
  max: number;
  /** Values sorted ascending, for the Dixon ratios. */
  sorted: number[];
}

/** Mean, sample SD and the sorted values. Null for fewer than two values. */
export const describe = (xs: number[]): Stats | null => {
  const clean = xs.filter(v => Number.isFinite(v));
  const n = clean.length;
  if (n < 2) return null;
  const mean = clean.reduce((s, v) => s + v, 0) / n;
  const varSum = clean.reduce((s, v) => s + (v - mean) ** 2, 0);
  const sd = Math.sqrt(varSum / (n - 1));
  const sorted = [...clean].sort((a, b) => a - b);
  return { n, mean, sd, min: sorted[0], max: sorted[n - 1], sorted };
};

// --- Grubbs ----------------------------------------------------------------

/**
 * Two-sided Grubbs critical value G_crit for sample size n at significance α, from the t
 * distribution (NIST §1.3.5.17). No table is stored; t is the 1 − α/(2n) quantile of
 * Student's t with n−2 degrees of freedom.
 */
export const grubbsCritical = (n: number, alpha: number): number => {
  if (!(n >= 3) || !(alpha > 0 && alpha < 1)) return NaN;
  const t = tQuantile(1 - alpha / (2 * n), n - 2);
  if (!Number.isFinite(t)) return NaN;
  return ((n - 1) / Math.sqrt(n)) * Math.sqrt((t * t) / (n - 2 + t * t));
};

export interface GrubbsResult {
  n: number;
  alpha: Alpha;
  mean: number;
  sd: number;
  /** The single most-extreme value (largest |x − x̄|) — the one Grubbs tests. */
  value: number;
  /** Its position in the input array (0-based). */
  index: number;
  /** |value − x̄|. */
  deviation: number;
  /** G = max|x_i − x̄| / s. */
  G: number;
  gCrit: number;
  /** True when G exceeds G_crit: the value is an outlier at this α. */
  flagged: boolean;
}

/**
 * Two-sided Grubbs test on the single most-extreme value. Needs at least three finite
 * values; returns an error otherwise. All-equal data (s = 0) gives G = 0 and no flag.
 */
export const grubbs = (xs: number[], alpha: Alpha): GrubbsResult | { error: string } => {
  const clean = xs.map((v, i) => ({ v, i })).filter(p => Number.isFinite(p.v));
  const n = clean.length;
  if (n < 3) return { error: 'Grubbs’ test needs at least three values.' };
  const stats = describe(clean.map(p => p.v))!;
  const { mean, sd } = stats;
  // Most-extreme point by absolute deviation.
  let best = clean[0], bestDev = Math.abs(clean[0].v - mean);
  for (const p of clean) {
    const d = Math.abs(p.v - mean);
    if (d > bestDev) { bestDev = d; best = p; }
  }
  const G = sd > 0 ? bestDev / sd : 0;
  const gCrit = grubbsCritical(n, alpha);
  return {
    n, alpha, mean, sd,
    value: best.v, index: best.i, deviation: bestDev,
    G, gCrit,
    flagged: sd > 0 && G > gCrit,
  };
};

// --- Dixon's Q -------------------------------------------------------------

/**
 * Critical values of Dixon's Q (the Q10 = gap/range ratio), two-tailed, from Rorabacher
 * 1991 Table I. Indexed by n (number of observations). Values cross-checked against the
 * tables reproduced in the NIST-cited analytical-chemistry literature (LibreTexts,
 * Analytical Chemistry 2.1) and Wikipedia, which agree to all three decimals.
 *
 * The extended subrange ratios r11, r21 and r22 for larger n are deliberately NOT included:
 * their published critical values could not be confirmed against the primary source and
 * have a documented history of transcription errors (noted in the Anal. Chem. literature).
 * Rather than encode numbers that might be wrong, the Q test here covers only n = 3-10,
 * which is the canonical single-outlier Dixon table; for larger sets use Grubbs, which has
 * no table limit.
 */
export const DIXON_N_MIN = 3;
export const DIXON_N_MAX = 10;

const DIXON_Q: Record<number, Record<number, number>> = {
  // n:            α=0.10   α=0.05   α=0.01
  3: { 0.1: 0.941, 0.05: 0.970, 0.01: 0.994 },
  4: { 0.1: 0.765, 0.05: 0.829, 0.01: 0.926 },
  5: { 0.1: 0.642, 0.05: 0.710, 0.01: 0.821 },
  6: { 0.1: 0.560, 0.05: 0.625, 0.01: 0.740 },
  7: { 0.1: 0.507, 0.05: 0.568, 0.01: 0.680 },
  8: { 0.1: 0.468, 0.05: 0.526, 0.01: 0.634 },
  9: { 0.1: 0.437, 0.05: 0.493, 0.01: 0.598 },
  10: { 0.1: 0.412, 0.05: 0.466, 0.01: 0.568 },
};

/** Rorabacher Q critical value, or null when n is outside the tabulated range 3-10. */
export const dixonCritical = (n: number, alpha: Alpha): number | null => {
  const row = DIXON_Q[n];
  return row ? row[alpha] : null;
};

export interface DixonCandidate {
  end: 'low' | 'high';
  value: number;
  /** Q = gap/range for this end. */
  Q: number;
  flagged: boolean;
}

export interface DixonResult {
  n: number;
  alpha: Alpha;
  /** True when 3 ≤ n ≤ 10, i.e. the Q10 table applies. */
  applicable: boolean;
  /** Rorabacher critical value, or null when n is out of range. */
  qCrit: number | null;
  /** Range x_(n) − x_(1); the Q denominator. */
  range: number;
  /** Low and high candidates, each with its Q and flag. Empty when not applicable. */
  candidates: DixonCandidate[];
}

/**
 * Dixon's Q test (Q10 = gap/range) on both the smallest and largest value. Two-tailed,
 * so the same critical value applies to each end. Only valid for 3 ≤ n ≤ 10. A set with no
 * spread (range 0) gives Q = 0 and no flag.
 */
export const dixon = (xs: number[], alpha: Alpha): DixonResult => {
  const stats = describe(xs);
  const n = stats ? stats.n : xs.filter(Number.isFinite).length;
  const applicable = !!stats && n >= DIXON_N_MIN && n <= DIXON_N_MAX;
  const qCrit = applicable ? dixonCritical(n, alpha) : null;
  if (!stats || !applicable || qCrit === null) {
    return { n, alpha, applicable: false, qCrit, range: stats ? stats.max - stats.min : NaN, candidates: [] };
  }
  const s = stats.sorted;
  const range = s[n - 1] - s[0];
  const qLow = range > 0 ? (s[1] - s[0]) / range : 0;
  const qHigh = range > 0 ? (s[n - 1] - s[n - 2]) / range : 0;
  return {
    n, alpha, applicable: true, qCrit, range,
    candidates: [
      { end: 'low', value: s[0], Q: qLow, flagged: range > 0 && qLow > qCrit },
      { end: 'high', value: s[n - 1], Q: qHigh, flagged: range > 0 && qHigh > qCrit },
    ],
  };
};
