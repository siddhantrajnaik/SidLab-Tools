// Protein-assay standard curve (Bradford, BCA): least-squares line or quadratic through the
// standards, then interpolation of unknowns.
//
// Practice follows Thermo Fisher's "Protein assay data analysis" guidance: replicate readings
// of a standard are averaged before fitting, the zero standard's absorbance is subtracted from
// all others, a linear or curvilinear fit is chosen to suit the assay, and samples are best
// read from within the standards' range
// (https://www.thermofisher.com/ca/en/home/life-science/protein-biology/protein-biology-learning-center/protein-biology-resource-library/pierce-protein-methods/protein-assay-data-analysis.html).
// The fit itself is ordinary least squares (identical to numpy.polyfit); nothing here is a
// vendor-specific curve model.

export type Model = 'linear' | 'quadratic';
export interface Point { conc: number; abs: number }

export interface ParsedRows { rows: number[][]; skipped: number[] }

/** Parse pasted text row by row: a line that does not give enough numbers is reported and
 * dropped on its own, and never shifts later rows. Separators: tab, comma, semicolon, space. */
export function parseRows(text: string, minCols: number, maxCols = minCols): ParsedRows {
  const rows: number[][] = [];
  const skipped: number[] = [];
  text.split(/\r?\n/).forEach((line, idx) => {
    if (line.trim() === '') return;
    const t = line.trim();
    // "0,115" is a decimal comma or a thousands separator; reading it as two numbers would
    // turn an absorbance into a dilution factor, so it is reported rather than guessed.
    const cells = /^[-+]?\d+,\d+$/.test(t) ? [NaN] : t.split(/[\t,; ]+/).map(c => (c === '' ? NaN : Number(c)));
    // Every cell present must be a number, and there may be no more than maxCols of them:
    // "0.69 1:10" must not be read as an undiluted 0.69.
    if (cells.length < minCols || cells.length > maxCols || cells.some(n => !Number.isFinite(n))) { skipped.push(idx + 1); return; }
    rows.push(cells);
  });
  return { rows, skipped };
}

export interface Fit {
  model: Model;
  coeffs: number[];          // [intercept, slope] or [c, b, a] for y = c + b x + a x^2
  r2: number;
  residualSd?: number;       // sqrt(SSE / (n - parameters)); absent when n equals the parameter count
  points: Point[];           // averaged, blank-corrected points actually fitted
  blank: number;             // absorbance subtracted (0 when not subtracting)
  absMin: number; absMax: number; concMin: number; concMax: number;
  warnings: string[];
}
export interface FitResult { fit?: Fit; error?: string }

function solve(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  const M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12 * (Math.abs(M[0][0]) || 1)) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((r, i) => r[n] / r[i]);
}

export const evalPoly = (coeffs: number[], x: number): number => coeffs.reduce((s, c, k) => s + c * x ** k, 0);

/** Fit standards. Replicates at the same concentration are averaged first. With
 * subtractBlank, the mean absorbance of standards at concentration 0 is subtracted from every
 * point and those zero standards are then left out of the fit. */
export function fitStandards(raw: Point[], model: Model, subtractBlank: boolean): FitResult {
  const warnings: string[] = [];
  let pts = raw.filter(p => Number.isFinite(p.conc) && Number.isFinite(p.abs));
  let blank = 0;
  if (subtractBlank) {
    const zeros = pts.filter(p => p.conc === 0);
    if (zeros.length === 0) return { error: 'Blank subtraction needs a standard at concentration 0.' };
    blank = zeros.reduce((s, p) => s + p.abs, 0) / zeros.length;
    pts = pts.filter(p => p.conc !== 0).map(p => ({ conc: p.conc, abs: p.abs - blank }));
  }
  const groups = new Map<number, number[]>();
  for (const p of pts) groups.set(p.conc, [...(groups.get(p.conc) ?? []), p.abs]);
  const points = [...groups.entries()].map(([conc, a]) => ({ conc, abs: a.reduce((s, v) => s + v, 0) / a.length })).sort((p, q) => p.conc - q.conc);
  const k = model === 'linear' ? 2 : 3;
  if (points.length < k) return { error: `A ${model} fit needs at least ${k} different standard concentrations.` };

  // Normal equations for y = sum c_j x^j.
  // Solved in units of the largest standard, so the singularity test does not depend on
  // whether the concentrations were entered in mg/mL, µg/mL or mol/L; coefficients are
  // converted back below.
  const scale = Math.max(...points.map(p => Math.abs(p.conc))) || 1;
  const A: number[][] = [], b: number[] = [];
  for (let i = 0; i < k; i++) {
    A.push([]);
    for (let j = 0; j < k; j++) A[i].push(points.reduce((s, p) => s + (p.conc / scale) ** (i + j), 0));
    b.push(points.reduce((s, p) => s + p.abs * (p.conc / scale) ** i, 0));
  }
  const scaled = solve(A, b);
  const coeffs = scaled && scaled.map((c, j) => c / scale ** j);
  if (!coeffs) return { error: 'The standards cannot be fitted (check for repeated or missing concentrations).' };

  const n = points.length;
  const mean = points.reduce((s, p) => s + p.abs, 0) / n;
  const sse = points.reduce((s, p) => s + (p.abs - evalPoly(coeffs, p.conc)) ** 2, 0);
  const sst = points.reduce((s, p) => s + (p.abs - mean) ** 2, 0);
  const r2 = sst === 0 ? NaN : 1 - sse / sst;
  const fit: Fit = {
    model, coeffs, r2, points, blank,
    residualSd: n > k ? Math.sqrt(sse / (n - k)) : undefined,
    absMin: Math.min(...points.map(p => p.abs)), absMax: Math.max(...points.map(p => p.abs)),
    concMin: points[0].conc, concMax: points[n - 1].conc,
    warnings,
  };
  if (n === k) warnings.push(`${n} points for a ${k}-parameter fit: it passes through every point, so R² = 1 says nothing about quality.`);
  if (model === 'quadratic') {
    const [, bq, aq] = coeffs;
    if (aq !== 0) {
      const xv = -bq / (2 * aq);
      if (xv > fit.concMin && xv < fit.concMax) warnings.push('The fitted curve turns over inside the standard range, so absorbance does not rise steadily with concentration. Drop the top standard(s) or use the linear fit.');
    }
  }
  return { fit };
}

export interface Reading {
  abs: number;                // as entered
  corrected: number;          // after blank subtraction
  conc?: number;              // before dilution factor
  concUndiluted?: number;     // conc x dilution factor
  flag?: 'below' | 'above' | 'no-solution';
  note?: string;
}

/** Interpolate an unknown absorbance. */
export function readUnknown(fit: Fit, abs: number, dilution = 1): Reading {
  const y = abs - fit.blank;
  const r: Reading = { abs, corrected: y };
  let x: number | undefined;
  if (fit.model === 'linear') {
    const [c, m] = fit.coeffs;
    x = m === 0 ? undefined : (y - c) / m;
  } else {
    const [c, b, a] = fit.coeffs;
    if (a === 0) x = b === 0 ? undefined : (y - c) / b;
    else {
      const disc = b * b - 4 * a * (c - y);
      if (disc >= 0) {
        const s = Math.sqrt(disc);
        const roots = [(-b + s) / (2 * a), (-b - s) / (2 * a)];
        const dist = (v: number) => (v < fit.concMin ? fit.concMin - v : v > fit.concMax ? v - fit.concMax : 0);
        // Of the two roots, the one nearest the standard range is the physical one.
        x = roots.sort((p, q) => dist(p) - dist(q))[0];
      }
    }
  }
  if (x === undefined || !Number.isFinite(x)) {
    r.flag = 'no-solution';
    r.note = 'The fitted curve never reaches this absorbance.';
    return r;
  }
  r.conc = x;
  r.concUndiluted = x * dilution;
  if (y < fit.absMin) { r.flag = 'below'; r.note = 'Below the lowest standard: dilute less or add lower standards.'; }
  else if (y > fit.absMax) { r.flag = 'above'; r.note = 'Above the highest standard: dilute the sample and repeat.'; }
  if (x < 0 && !r.flag) { r.flag = 'below'; r.note = 'Negative concentration: the reading is below the fitted curve.'; }
  return r;
}
