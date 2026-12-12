/**
 * Plaque-assay titer and multiplicity of infection.
 *
 * Titer (PFU/mL) = plaques counted / (dilution × volume plated in mL). This is the definition
 * of a plaque-forming unit concentration, as used in e.g. Baer A, Kehn-Hall K. J Vis Exp
 * 2014;(93):e52065, doi:10.3791/52065. Replicate wells at one dilution are averaged.
 *
 * MOI = infectious units added / cells. Infection of cells is Poisson (Ellis EL, Delbrück M.
 * J Gen Physiol 1939;22:365-384): at a mean of m infectious units per cell the fraction
 * with k particles is e^−m · m^k / k!, so the fraction infected by at least one is 1 − e^−m.
 */

export interface PlaqueRow {
  /** log10 of the dilution plated, e.g. -5 for 10^-5 */
  logDilution: number;
  /** plaque counts of the replicate wells at that dilution */
  counts: number[];
  /** volume of diluted virus put on each well, in mL */
  volumeMl: number;
}

export interface PlaqueResult {
  meanCount: number;
  totalPlaques: number;
  wells: number;
  pfuPerMl: number;
  /** relative standard deviation of the summed Poisson count, 1/√plaques; null if none */
  relativeError: number | null;
}

export const plaqueTiter = (row: PlaqueRow): PlaqueResult | null => {
  const counts = row.counts.filter(c => Number.isFinite(c) && c >= 0);
  if (counts.length === 0 || !(row.volumeMl > 0) || !Number.isFinite(row.logDilution)) return null;
  const total = counts.reduce((a, b) => a + b, 0);
  const mean = total / counts.length;
  return {
    meanCount: mean,
    totalPlaques: total,
    wells: counts.length,
    pfuPerMl: mean / (Math.pow(10, row.logDilution) * row.volumeMl),
    relativeError: total > 0 ? 1 / Math.sqrt(total) : null,
  };
};

/**
 * Stock titer from several dilutions: the mean of the dilutions that had plaques. A dilution
 * with none is over-diluted, not a measurement of zero, so it is left out; averaging it in
 * halved the titer of a stock with one countable and one empty dilution.
 */
export const stockTiter = (results: PlaqueResult[]): number | null =>
  meanTiter(results.filter(r => r.totalPlaques > 0).map(r => r.pfuPerMl));

/** Plain mean of per-dilution titers. */
export const meanTiter = (titers: number[]): number | null =>
  titers.length ? titers.reduce((a, b) => a + b, 0) / titers.length : null;

/** Volume of virus stock (mL) for a given MOI: MOI × cells / titer. */
export const virusVolumeMl = (moi: number, cells: number, titerPerMl: number): number =>
  moi > 0 && cells > 0 && titerPerMl > 0 ? (moi * cells) / titerPerMl : NaN;

/** Poisson fractions of cells receiving 0, 1, and 2 or more infectious units at a mean of `moi`. */
export const poissonFractions = (moi: number) => {
  const p0 = Math.exp(-moi);
  const p1 = moi * p0;
  return { p0, p1, atLeast1: 1 - p0, atLeast2: 1 - p0 - p1 };
};
