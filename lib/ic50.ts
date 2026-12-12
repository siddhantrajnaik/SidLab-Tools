/**
 * Dose-response: four-parameter logistic (4PL) fit for IC50 / EC50.
 *
 *   y = Bottom + (Top − Bottom) / (1 + 10^((logIC50 − x) · Hill)),   x = log10(concentration)
 *
 * This is the form GraphPad Prism calls "log(agonist) vs. response — variable slope"
 * (four parameters); Hill < 0 gives a falling (inhibition) curve, Hill > 0 a rising one.
 * The IC50 it returns is the *relative* IC50 — the concentration halfway between the
 * fitted Bottom and Top plateaus (Sebaugh JL, Pharm Stat 2011;10:128-134, doi:10.1002/pst.426;
 * NCGC Assay Guidance Manual, "Assay Operations for SAR Support", NBK91994). The *absolute*
 * IC50 (concentration giving 50% of the control response) is a different number whenever the
 * plateaus are not exactly 0 and 100; concentrationAtResponse() gives it for any response level.
 *
 * Fitted by Levenberg-Marquardt least squares. Standard errors come from s²·(JᵀJ)⁻¹ with
 * s² = SSR / (n − free parameters), the estimate scipy.optimize.curve_fit returns; the tests
 * compare against scipy. The 95% interval on the IC50 is built on the log10 scale and
 * back-transformed, so it is asymmetric.
 */
import { tCritical95 } from './qpcr';

export interface Params4 { bottom: number; top: number; logIC50: number; hill: number; }

export const logistic4 = (x: number, p: Params4): number =>
  p.bottom + (p.top - p.bottom) / (1 + Math.pow(10, (p.logIC50 - x) * p.hill));

export interface Fixed { bottom?: number; top?: number; }

export interface FitResult {
  params: Params4;
  se: { bottom: number; top: number; logIC50: number; hill: number }; // NaN for a fixed parameter
  ic50: number;
  ic50CI: [number, number];
  ssr: number;
  df: number;
  n: number;
  rSquared: number;
  freeParams: number;
}

const KEYS: (keyof Params4)[] = ['bottom', 'top', 'logIC50', 'hill'];

/** Solve the small symmetric system A·x = b by Gauss-Jordan; also returns A⁻¹ when asked. */
const invert = (a: number[][]): number[][] | null => {
  const n = a.length;
  const m = a.map((row, i) => [...row, ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))]);
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(m[r][c]) > Math.abs(m[piv][c])) piv = r;
    if (Math.abs(m[piv][c]) < 1e-300) return null;
    [m[c], m[piv]] = [m[piv], m[c]];
    const d = m[c][c];
    for (let k = 0; k < 2 * n; k++) m[c][k] /= d;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = m[r][c];
      if (f !== 0) for (let k = 0; k < 2 * n; k++) m[r][k] -= f * m[c][k];
    }
  }
  return m.map(row => row.slice(n));
};

const ssrOf = (x: number[], y: number[], p: Params4) =>
  x.reduce((acc, xi, i) => acc + (y[i] - logistic4(xi, p)) ** 2, 0);

/** Partial derivatives of the model with respect to bottom, top, logIC50, hill. */
const gradient = (x: number, p: Params4): number[] => {
  const u = Math.pow(10, (p.logIC50 - x) * p.hill);
  const d = 1 + u;
  const span = p.top - p.bottom;
  const common = (-span * u * Math.LN10) / (d * d);
  return [1 - 1 / d, 1 / d, common * p.hill, common * (p.logIC50 - x)];
};

/** x = log10 concentration (concentration must be > 0), y = response. */
export const fit4PL = (x: number[], y: number[], fixed: Fixed = {}): FitResult | null => {
  const n = Math.min(x.length, y.length);
  const xs = x.slice(0, n), ys = y.slice(0, n);
  const free = KEYS.filter(k => !(k in fixed && fixed[k as 'bottom' | 'top'] !== undefined));
  if (n < free.length + 1 || new Set(xs).size < free.length || xs.some(v => !isFinite(v)) || ys.some(v => !isFinite(v))) return null;

  // Starting values from the data: plateaus from the extremes, midpoint by interpolation.
  const lo = Math.min(...ys), hi = Math.max(...ys);
  const order = xs.map((_, i) => i).sort((a, b) => xs[a] - xs[b]);
  const falling = ys[order[order.length - 1]] < ys[order[0]];
  const bottom0 = fixed.bottom ?? lo;
  const top0 = fixed.top ?? hi;
  const mid = (bottom0 + top0) / 2;
  let l0 = xs[order[Math.floor(n / 2)]];
  for (let k = 1; k < n; k++) {
    const a = ys[order[k - 1]] - mid, b = ys[order[k]] - mid;
    if (a === 0) { l0 = xs[order[k - 1]]; break; }
    if (a * b < 0) { l0 = xs[order[k - 1]] + ((xs[order[k]] - xs[order[k - 1]]) * Math.abs(a)) / (Math.abs(a) + Math.abs(b)); break; }
  }

  const run = (start: Params4) => {
    let p = { ...start };
    let ssr = ssrOf(xs, ys, p);
    let lambda = 1e-3;
    for (let iter = 0; iter < 500; iter++) {
      const A = free.map(() => free.map(() => 0));
      const g = free.map(() => 0);
      for (let i = 0; i < n; i++) {
        const grad = gradient(xs[i], p);
        const r = ys[i] - logistic4(xs[i], p);
        free.forEach((ki, a) => {
          g[a] += grad[KEYS.indexOf(ki)] * r;
          free.forEach((kj, b) => { A[a][b] += grad[KEYS.indexOf(ki)] * grad[KEYS.indexOf(kj)]; });
        });
      }
      let accepted = false;
      for (let tries = 0; tries < 40; tries++) {
        const damped = A.map((row, a) => row.map((v, b) => (a === b ? v * (1 + lambda) + 1e-300 : v)));
        const inv = invert(damped);
        if (inv) {
          const step = inv.map(row => row.reduce((s, v, b) => s + v * g[b], 0));
          const q = { ...p };
          free.forEach((k, a) => { q[k] += step[a]; });
          const nssr = ssrOf(xs, ys, q);
          if (isFinite(nssr) && nssr <= ssr) {
            const rel = (ssr - nssr) / (ssr + 1e-300);
            p = q; ssr = nssr; lambda = Math.max(lambda / 10, 1e-12); accepted = true;
            if (rel < 1e-14) return { p, ssr };
            break;
          }
        }
        lambda *= 10;
      }
      if (!accepted) break;
    }
    return { p, ssr };
  };

  // The sign and size of the Hill slope are the hard part to guess: try both signs.
  const hillStart = falling ? [-1, -2, -0.5] : [1, 2, 0.5];
  let best: { p: Params4; ssr: number } | null = null;
  for (const h of hillStart) {
    const r = run({ bottom: bottom0, top: top0, logIC50: l0, hill: h });
    if (!best || r.ssr < best.ssr) best = r;
  }
  if (!best) return null;
  const p = best.p;
  if (fixed.bottom !== undefined) p.bottom = fixed.bottom;
  if (fixed.top !== undefined) p.top = fixed.top;

  const df = n - free.length;
  const A = free.map(() => free.map(() => 0));
  for (let i = 0; i < n; i++) {
    const grad = gradient(xs[i], p);
    free.forEach((ki, a) => free.forEach((kj, b) => { A[a][b] += grad[KEYS.indexOf(ki)] * grad[KEYS.indexOf(kj)]; }));
  }
  const inv = invert(A);
  const s2 = best.ssr / df;
  const se = { bottom: NaN, top: NaN, logIC50: NaN, hill: NaN };
  free.forEach((k, a) => { se[k] = inv && inv[a][a] > 0 ? Math.sqrt(s2 * inv[a][a]) : NaN; });
  const t = tCritical95(df);
  const mean = ys.reduce((a, b) => a + b, 0) / n;
  const sst = ys.reduce((a, b) => a + (b - mean) ** 2, 0);
  return {
    params: p, se, ssr: best.ssr, df, n, freeParams: free.length,
    ic50: Math.pow(10, p.logIC50),
    ic50CI: [Math.pow(10, p.logIC50 - t * se.logIC50), Math.pow(10, p.logIC50 + t * se.logIC50)],
    rSquared: sst > 0 ? 1 - best.ssr / sst : NaN,
  };
};

/**
 * Concentration at which the fitted curve reaches `response` (the inverse of the 4PL).
 * With response = 50 on a 0-100% control scale this is the absolute IC50.
 * Returns null when the response lies outside the open interval between Bottom and Top.
 */
export const concentrationAtResponse = (p: Params4, response: number): number | null => {
  const lo = Math.min(p.bottom, p.top), hi = Math.max(p.bottom, p.top);
  if (!(response > lo && response < hi) || p.hill === 0) return null;
  const ratio = (p.top - response) / (response - p.bottom);
  return Math.pow(10, p.logIC50 - Math.log10(ratio) / p.hill);
};

/** True when the IC50 lies between the lowest and highest tested concentration. */
export const ic50InRange = (x: number[], logIC50: number): boolean =>
  x.length > 0 && logIC50 >= Math.min(...x) && logIC50 <= Math.max(...x);
