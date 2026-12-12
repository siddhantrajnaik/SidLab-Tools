/**
 * Limit of detection and quantitation from a calibration curve.
 *
 * ICH Q2(R1) Validation of Analytical Procedures: Text and Methodology (1994/2005),
 * sections 6.3 and 7.3, "Based on the Standard Deviation of the Response and the Slope":
 *     DL = 3.3 σ / S        QL = 10 σ / S
 * S is the slope of the calibration curve; σ is the standard deviation of the response, which
 * may be (6.3.1) the SD of blank responses, or (6.3.2) the residual standard deviation of a
 * regression line, or the standard deviation of y-intercepts of regression lines.
 * https://www.ema.europa.eu/en/documents/scientific-guideline/ich-q-2-r1-validation-analytical-procedures-text-methodology-step-5_en.pdf
 *
 * Regression is ordinary least squares: residual SD s = sqrt(SSE/(n − 2)); the standard error
 * of the intercept, s·sqrt(1/n + x̄²/Sxx), is used as the SD of the y-intercept (the usual way
 * to estimate it from a single curve). Checked against scipy.stats.linregress.
 * ICH says the curve should be made in the range of the DL/QL, not over the full working range.
 */
import { pairCells, parseCells } from './qpcr';

export interface Fit {
  n: number; slope: number; intercept: number; r2: number;
  residualSd: number; interceptSe: number; slopeSe: number;
}

export const linearFit = (x: number[], y: number[]): Fit | { error: string } => {
  const n = x.length;
  if (n < 3) return { error: 'At least three calibration points are needed.' };
  const mx = x.reduce((a, b) => a + b, 0) / n, my = y.reduce((a, b) => a + b, 0) / n;
  let sxx = 0, sxy = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxx += (x[i] - mx) ** 2; sxy += (x[i] - mx) * (y[i] - my); syy += (y[i] - my) ** 2; }
  if (sxx === 0) return { error: 'All concentrations are the same.' };
  const slope = sxy / sxx, intercept = my - slope * mx;
  let sse = 0;
  for (let i = 0; i < n; i++) sse += (y[i] - intercept - slope * x[i]) ** 2;
  const residualSd = Math.sqrt(sse / (n - 2));
  return {
    n, slope, intercept, r2: syy === 0 ? NaN : 1 - sse / syy,
    residualSd, slopeSe: residualSd / Math.sqrt(sxx),
    interceptSe: residualSd * Math.sqrt(1 / n + mx * mx / sxx),
  };
};

export const DL_FACTOR = 3.3;  // ICH Q2(R1) 6.3
export const QL_FACTOR = 10;   // ICH Q2(R1) 7.3

export const limits = (sigma: number, slope: number) => ({
  dl: DL_FACTOR * sigma / slope,
  ql: QL_FACTOR * sigma / slope,
});

export type SigmaSource = 'residual' | 'intercept' | 'blank';

export interface LodResult {
  fit: Fit; sigma: number; source: SigmaSource; dl: number; ql: number; dropped: number;
}

export const lodFromCurve = (
  concText: string, responseText: string, source: SigmaSource, blankText = '',
): LodResult | { error: string } => {
  const { x, y, dropped } = pairCells(parseCells(concText), parseCells(responseText));
  const fit = linearFit(x, y);
  if ('error' in fit) return fit;
  if (!(fit.slope > 0)) return { error: 'The slope is not positive; the response does not rise with concentration.' };
  let sigma: number;
  if (source === 'blank') {
    const b = parseCells(blankText).filter((v): v is number => v !== null);
    if (b.length < 2) return { error: 'Enter at least two blank responses.' };
    const m = b.reduce((a, c) => a + c, 0) / b.length;
    sigma = Math.sqrt(b.reduce((a, c) => a + (c - m) ** 2, 0) / (b.length - 1));
  } else sigma = source === 'residual' ? fit.residualSd : fit.interceptSe;
  return { fit, sigma, source, dropped, ...limits(sigma, fit.slope) };
};
