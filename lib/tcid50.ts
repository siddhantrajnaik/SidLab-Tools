/**
 * 50% endpoint titration: TCID50 (or LD50 / ID50) from a dilution series, by the
 * Reed-Muench and Spearman-Kärber methods.
 *
 * Primary papers: Reed LJ, Muench H. Am J Hyg 1938;27:493-497; Spearman C. Br J Psychol
 * 1908;2:227-242; Kärber G. Arch Exp Pathol Pharmakol 1931;162:480-483.
 * The worked example used by the tests (10 animals per dilution, 10^-1 to 10^-7, reproduced
 * in Ramakrishnan MA, World J Virol 2016;5(2):85-86, doi:10.5501/wjv.v5.i2.85) gives
 * Reed-Muench 10^-6.23 and Spearman-Kärber 10^-6.2. The original 1938 paper was not read for
 * this module; the method is implemented as that article and the proportionate-distance
 * definition describe it.
 *
 * Dilutions are entered as log10 of the dilution (10^-3 is -3), most concentrated first.
 */

export interface DilutionRow {
  /** log10 of the dilution, e.g. -3 for 10^-3. */
  logDilution: number;
  /** wells (or animals) showing effect */
  positive: number;
  /** wells (or animals) inoculated */
  total: number;
}

export interface ReedMuenchRow extends DilutionRow {
  cumPositive: number;
  cumNegative: number;
  percent: number;
}

export interface ReedMuenchResult {
  rows: ReedMuenchRow[];
  /** log10 of the dilution that infects 50% of wells, e.g. -6.23 */
  logEndpoint: number;
  proportionateDistance: number;
  /** the dilution at or above 50% and the one below it */
  above: number;
  below: number;
}

const valid = (r: DilutionRow) =>
  Number.isFinite(r.logDilution) && Number.isInteger(r.positive) && Number.isInteger(r.total) &&
  r.total > 0 && r.positive >= 0 && r.positive <= r.total;

/**
 * Reed & Muench (1938). Positives are accumulated from the most dilute end (an animal that
 * responds at a dilution would have responded at every stronger one); negatives from the
 * most concentrated end. Percent = cumulative positive / (cumulative positive + cumulative
 * negative). The 50% point lies between the last dilution at or above 50% and the next:
 *   proportionate distance = (% above − 50) / (% above − % below)
 *   log10 endpoint = log10(dilution above) − distance × (log step between the two dilutions)
 * Percentages are not rounded. The published example prints them as whole numbers (63% and 7% for
 * 63.6% and 7.1%), which gives a distance of 0.23 and 10^-6.23; unrounded the distance is 0.2414.
 */
export const reedMuench = (input: DilutionRow[]): ReedMuenchResult | null => {
  if (input.length < 2 || !input.every(valid)) return null;
  const sorted = [...input].sort((a, b) => b.logDilution - a.logDilution);
  if (new Set(sorted.map(r => r.logDilution)).size !== sorted.length) return null;
  const n = sorted.length;
  const cumPos = new Array<number>(n), cumNeg = new Array<number>(n);
  let acc = 0;
  for (let i = n - 1; i >= 0; i--) { acc += sorted[i].positive; cumPos[i] = acc; }
  acc = 0;
  for (let i = 0; i < n; i++) { acc += sorted[i].total - sorted[i].positive; cumNeg[i] = acc; }
  const rows: ReedMuenchRow[] = sorted.map((r, i) => {
    const pct = (100 * cumPos[i]) / (cumPos[i] + cumNeg[i]);
    return { ...r, cumPositive: cumPos[i], cumNegative: cumNeg[i], percent: pct };
  });
  for (let i = 0; i < n - 1; i++) {
    if (rows[i].percent >= 50 && rows[i + 1].percent < 50) {
      const above = rows[i].percent, below = rows[i + 1].percent;
      const pd = (above - 50) / (above - below);
      const step = rows[i].logDilution - rows[i + 1].logDilution;
      return { rows, logEndpoint: rows[i].logDilution - pd * step, proportionateDistance: pd, above, below };
    }
  }
  return null;
};

export interface SpearmanKarberResult {
  /** log10 of the 50% endpoint dilution, e.g. -6.2 */
  logEndpoint: number;
  step: number;
  sumProportions: number;
  /** true when the first dilution is 100% positive and the last is 0% */
  bracketed: boolean;
}

/**
 * Spearman (1908) / Kärber (1931), equal dilution steps d (in log10 units):
 *   log10 endpoint = −[ x0 − d/2 + d·Σ(rᵢ/nᵢ) ]
 * where x0 is the −log10 of the first dilution, taken as 100% positive, and the sum runs
 * over every dilution from it. This is the form in Ramakrishnan 2016 (x0 = 5, Σ = 17/10 over
 * the dilutions from 10^-5 on, i.e. the same as x0 = 1 and Σ = 5.7 over all seven).
 * The estimate assumes responses run from 100% to 0% across the series; when they do not,
 * `bracketed` is false and the value is biased toward the series' edge.
 */
export const spearmanKarber = (input: DilutionRow[]): SpearmanKarberResult | null => {
  if (input.length < 2 || !input.every(valid)) return null;
  const sorted = [...input].sort((a, b) => b.logDilution - a.logDilution);
  const d = sorted[0].logDilution - sorted[1].logDilution;
  if (!(d > 0)) return null;
  for (let i = 1; i < sorted.length; i++) {
    if (Math.abs(sorted[i - 1].logDilution - sorted[i].logDilution - d) > 1e-9) return null;
  }
  const p = sorted.map(r => r.positive / r.total);
  const sum = p.reduce((a, b) => a + b, 0);
  const x0 = -sorted[0].logDilution;
  return {
    logEndpoint: -(x0 - d / 2 + d * sum),
    step: d,
    sumProportions: sum,
    bracketed: p[0] === 1 && p[p.length - 1] === 0,
  };
};

/** Titer per mL of inoculum: 10^(−log endpoint) / mL inoculated per well. */
export const titerPerMl = (logEndpoint: number, inoculumMl: number): number =>
  inoculumMl > 0 ? Math.pow(10, -logEndpoint) / inoculumMl : NaN;

/**
 * PFU per TCID50. Sources disagree because the ratio depends on how the TCID50 was obtained:
 *  - ln 2 ≈ 0.693: Poisson, P(no infectious unit in a well) = e^−m = 0.5 at the endpoint, so m = ln 2
 *    per well; Bryan's ratio for a TCID50 taken from a curve fit of the dilution curve
 *    (as reported in Wulff NH, Tzatzaris M, Young PJ, J Clin Bioinforma 2012;2:5).
 *  - e^−γ ≈ 0.561 (γ = Euler's constant): the ratio when TCID50 is the Spearman-Kärber estimate
 *    (Govindarajulu, as derived and simulated in the same paper).
 * Each is shown; they are not averaged.
 */
export const PFU_PER_TCID50 = {
  poisson: Math.LN2,
  spearmanKarber: Math.exp(-0.5772156649015329),
};
