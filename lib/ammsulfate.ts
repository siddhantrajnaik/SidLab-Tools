// Ammonium sulfate precipitation: how much solid (NH4)2SO4, or saturated solution, to add to
// move a solution from one percent saturation to another.
//
// Source: Wingfield PT. Protein precipitation using ammonium sulfate. Curr Protoc Protein Sci
// 2001, Appendix 3F (doi:10.1002/0471140864.psa03fs13; open access at
// https://pmc.ncbi.nlm.nih.gov/articles/PMC4817497). Table A.3F.1 (adapted from Dawson et al.
// 1986) gives, for a saturated solution, the grams of (NH4)2SO4 per litre of solution (Gsat) and
// the specific volume. The text gives
//     weight (g) = Gsat (S2 - S1) / (1 - P S2),   P = specific volume x Gsat / 1000
// per litre of starting solution, with S1 and S2 as fractions of saturation, and
//     volume (ml) = 100 (S2 - S1) / (1 - S2)
// of saturated solution to add to 100 ml. The page itself states P = 0.2722 at 0 C and
// 0.2945 at 25 C, which the values below reproduce.

export interface SatData { tempC: number; gSat: number; specVol: number }

// Table A.3F.1: grams (NH4)2SO4 per litre of saturated solution; specific volume in ml/g.
export const SAT_TABLE: SatData[] = [
  { tempC: 0, gSat: 515.35, specVol: 0.5281 },
  { tempC: 10, gSat: 524.6, specVol: 0.5357 },
  { tempC: 20, gSat: 536.49, specVol: 0.5414 },
  { tempC: 25, gSat: 541.8, specVol: 0.5435 },
];

export const pFactor = (d: SatData): number => (d.specVol * d.gSat) / 1000;

export interface AmmSulfateInput { s1: number; s2: number; tempC: number; volumeMl: number }
export interface AmmSulfateResult {
  error?: string;
  gramsPerLitre?: number;
  grams?: number;
  p?: number;
  gSat?: number;
  // ml of saturated solution (Wingfield volume method) to add to volumeMl of starting solution.
  satVolumeMl?: number;
}

/** s1, s2 in percent saturation (0-100). */
export function ammoniumSulfate(i: AmmSulfateInput): AmmSulfateResult {
  const d = SAT_TABLE.find(r => r.tempC === i.tempC);
  if (!d) return { error: 'Temperature must be 0, 10, 20 or 25 C (the values Wingfield tabulates).' };
  if (![i.s1, i.s2, i.volumeMl].every(Number.isFinite)) return { error: 'Enter a number in every field.' };
  if (i.s1 < 0 || i.s2 > 100) return { error: 'Saturation must be between 0 and 100%.' };
  if (i.s2 <= i.s1) return { error: 'The final saturation must be higher than the starting saturation.' };
  if (!(i.volumeMl > 0)) return { error: 'Enter a starting volume above zero.' };
  const s1 = i.s1 / 100, s2 = i.s2 / 100;
  const p = pFactor(d);
  const gramsPerLitre = (d.gSat * (s2 - s1)) / (1 - p * s2);
  const out: AmmSulfateResult = { gramsPerLitre, grams: (gramsPerLitre * i.volumeMl) / 1000, p, gSat: d.gSat };
  if (s2 < 1) out.satVolumeMl = (i.volumeMl * (s2 - s1)) / (1 - s2);
  return out;
}
