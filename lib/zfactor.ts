/**
 * Plate-assay quality from control replicates.
 *
 * Z'-factor: Zhang JH, Chung TDY, Oldenburg KR (1999) A simple statistical parameter for use
 * in evaluation and validation of high throughput screening assays. J Biomol Screen 4(2):67-73.
 * doi:10.1177/108705719900400206.
 *     Z' = 1 − 3(σp + σn) / |μp − μn|
 * using the positive-control and negative-control means and standard deviations. Z' can be at
 * most 1. The 3 is the number of standard deviations kept on each side of the separation band.
 * Interpretation bands follow the table in that paper as reproduced on
 * https://en.wikipedia.org/wiki/Z-factor (the paper's own table was not retrievable
 * here): 1 > Z' ≥ 0.5 excellent, 0.5 > Z' > 0 weak, Z' = 0 yes/no, Z' < 0 overlap.
 * The cut-offs (1, 0.5, 0, below 0) are the commonly quoted ones; the exact wording of the
 * paper's labels for the middle band has not been checked, so the page names it by its range.
 * Others quote different cut-offs (e.g. 0.7 or 0.9 for "excellent"); those are not from Zhang.
 *
 * Standard deviation is the sample SD (n − 1 denominator); SEM = SD/√n; CV% = 100 SD/|mean|.
 */
import { parseCells } from './qpcr';

export interface Summary { n: number; mean: number; sd: number; sem: number; cv: number | null }

/** Summary of replicate values. SD, SEM and CV need at least two values. */
export const summarize = (values: number[]): Summary | null => {
  const n = values.length;
  if (n === 0) return null;
  const mean = values.reduce((a, b) => a + b, 0) / n;
  if (n < 2) return { n, mean, sd: NaN, sem: NaN, cv: null };
  const sd = Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1));
  return { n, mean, sd, sem: sd / Math.sqrt(n), cv: mean === 0 ? null : 100 * sd / Math.abs(mean) };
};

/** Numbers from pasted text, row by row; non-numeric cells are skipped and counted. */
export const parseReplicates = (text: string) => {
  const cells = parseCells(text);
  const values = cells.filter((v): v is number => v !== null);
  return { values, skipped: cells.length - values.length };
};

export type Band = 'ideal' | 'excellent' | 'weak' | 'yes/no' | 'overlap';

export const zBand = (z: number): Band =>
  z === 1 ? 'ideal' : z >= 0.5 ? 'excellent' : z > 0 ? 'weak' : z === 0 ? 'yes/no' : 'overlap';

export interface ZResult {
  positive: Summary; negative: Summary;
  zPrime: number; band: Band;
  /** μp / μn, or null if the negative mean is zero. */
  signalToBackground: number | null;
  /** |μp − μn| */
  window: number;
  /** 3(σp + σn) */
  bandWidth: number;
}

export const zPrime = (positive: number[], negative: number[]): ZResult | { error: string } => {
  const p = summarize(positive), n = summarize(negative);
  if (!p || !n) return { error: 'Enter values for both controls.' };
  if (p.n < 2 || n.n < 2) return { error: 'Each control needs at least two values to have a standard deviation.' };
  const window = Math.abs(p.mean - n.mean);
  if (window === 0) return { error: 'The two control means are equal, so Z′ is undefined.' };
  const bandWidth = 3 * (p.sd + n.sd);
  const z = 1 - bandWidth / window;
  return {
    positive: p, negative: n, zPrime: z, band: zBand(z), window, bandWidth,
    signalToBackground: n.mean === 0 ? null : p.mean / n.mean,
  };
};
