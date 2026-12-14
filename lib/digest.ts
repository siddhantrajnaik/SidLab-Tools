// Restriction digest set-up. Source: NEB, "Optimizing Restriction Endonuclease Reactions"
// (https://www.neb.com/en/protocols/optimizing-restriction-endonuclease-reactions) and the Star Activity
// usage guideline (https://www.neb.com/en/tools-and-resources/usage-guidelines/star-activity).
//   Typical reaction: 1 ug DNA, 5 uL 10X NEBuffer, 10 units enzyme (usually 1 uL), 50 uL total, 1 h.
//   Unit definition: the enzyme that fully digests 1 ug of substrate DNA in 50 uL in 60 minutes.
//   Star activity can result from glycerol above 5% v/v (NEB, Star Activity). NEB enzymes are
//   supplied in 50% glycerol, so the enzyme must stay at or under 10% of the reaction volume
//   (10% x 50% = 5%). NEB's own example: 1 uL each of two enzymes in a 20 uL double digest is
//   already 5% glycerol, which is why NEB recommends a 50 uL reaction and as few units as possible.
export const MAX_GLYCEROL_PCT = 5;
export const NEB_STORAGE_GLYCEROL_PCT = 50;
export const BUFFER_FOLD = 10;

export const glycerolPercent = (enzymeUl: number, storageGlycerolPct: number, totalUl: number): number =>
  (enzymeUl * storageGlycerolPct) / totalUl;

export interface DigestInput {
  massUg: number; dnaConcNgUl: number; unitsPerUg: number; enzymeUnitsPerUl: number; totalUl: number; enzymeGlycerolPct: number;
}
export interface DigestPlan {
  units: number; enzymeUl: number; bufferUl: number; dnaUl: number; waterUl: number;
  glycerolPct: number; enzymeFraction: number; warnings: string[]; error?: string;
}

export const planDigest = (i: DigestInput): DigestPlan => {
  const blank: DigestPlan = { units: NaN, enzymeUl: NaN, bufferUl: NaN, dnaUl: NaN, waterUl: NaN, glycerolPct: NaN, enzymeFraction: NaN, warnings: [] };
  const pos = (x: number) => Number.isFinite(x) && x > 0;
  if (![i.massUg, i.dnaConcNgUl, i.unitsPerUg, i.enzymeUnitsPerUl, i.totalUl].every(pos) || !(i.enzymeGlycerolPct >= 0)) {
    return { ...blank, error: 'Enter every value to see the reaction.' };
  }
  const units = i.massUg * i.unitsPerUg;
  const enzymeUl = units / i.enzymeUnitsPerUl;
  const bufferUl = i.totalUl / BUFFER_FOLD;
  const dnaUl = (i.massUg * 1000) / i.dnaConcNgUl;
  const waterUl = i.totalUl - enzymeUl - bufferUl - dnaUl;
  const glycerolPct = glycerolPercent(enzymeUl, i.enzymeGlycerolPct, i.totalUl);
  const warnings: string[] = [];
  if (glycerolPct > MAX_GLYCEROL_PCT) warnings.push(`Glycerol from the enzyme is ${glycerolPct.toPrecision(3)}%. NEB lists more than 5% as a cause of star activity; use fewer units or a larger volume.`);
  if (i.unitsPerUg < 1) warnings.push('Under 1 unit per µg is below NEB\'s unit definition (1 unit fully digests 1 µg in 50 µL in 60 minutes).');
  const out = { ...blank, units, enzymeUl, bufferUl, dnaUl, waterUl, glycerolPct, enzymeFraction: enzymeUl / i.totalUl, warnings };
  if (waterUl < 0) return { ...out, error: `DNA, buffer and enzyme come to ${(i.totalUl - waterUl).toPrecision(3)} µL, over the ${i.totalUl} µL total. Use a more concentrated DNA stock or a larger volume.` };
  return out;
};
