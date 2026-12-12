// Dilute a liquid reagent sold by mass percent and density (concentrated acids, ammonia,
// formaldehyde, glycerol solutions and so on).
//
// Definition (any general chemistry text; Merck/Sigma-Aldrich use the same one for their
// concentrated-acid tables):
//   c (mol/L) = w/100 × ρ (g/mL) × 1000 (mL/L) / M (g/mol) = 10 × w × ρ / M
// where w is mass percent (g solute per 100 g solution) and ρ the solution density.
// Density depends on temperature and lot, so the label or certificate of analysis for
// the bottle in hand overrides any table value.

export interface LiquidStock {
  /** Grams of solute per mL of reagent. */
  gramsPerMl: number;
  /** Grams of solute per litre of reagent. */
  gramsPerL: number;
  /** Molarity of the reagent, mol/L. */
  molarity: number;
  /** Molality, mol per kg of solvent; null at 100 % where no solvent remains. */
  molality: number | null;
  error?: string;
}

export const liquidStock = (percent: number, density: number, mw: number): LiquidStock => {
  const bad = (error: string): LiquidStock => ({ gramsPerMl: 0, gramsPerL: 0, molarity: 0, molality: null, error });
  if (!(percent > 0) || percent > 100) return bad('Percent must be above 0 and at most 100.');
  if (!(density > 0)) return bad('Enter the density.');
  if (!(mw > 0)) return bad('Enter a molecular weight.');
  const gramsPerMl = (percent / 100) * density;
  return {
    gramsPerMl,
    gramsPerL: gramsPerMl * 1000,
    molarity: (10 * percent * density) / mw,
    molality: percent >= 100 ? null : (1000 * percent) / (mw * (100 - percent)),
  };
};

export interface StockPrep {
  /** mL of reagent to measure (volume basis). */
  reagentMl: number;
  /** The same amount as mass of reagent, g, for weighing instead of pipetting. */
  reagentG: number;
  /** mL of water to add to reach the final volume (assumes volumes add; top up to the mark in practice). */
  diluentMl: number;
  error?: string;
}

/** Reagent needed for `finalMl` of `targetM`, from c1·V1 = c2·V2. */
export const stockPrep = (stockMolarity: number, density: number, targetM: number, finalMl: number): StockPrep => {
  const bad = (error: string): StockPrep => ({ reagentMl: 0, reagentG: 0, diluentMl: 0, error });
  if (!(stockMolarity > 0)) return bad('Reagent concentration is not valid.');
  if (!(targetM > 0) || !(finalMl > 0)) return bad('Enter a target molarity and a final volume.');
  if (targetM > stockMolarity) return bad(`The reagent is only ${stockMolarity.toPrecision(3)} M, so it cannot give a stronger solution.`);
  const reagentMl = (targetM * finalMl) / stockMolarity;
  return { reagentMl, reagentG: reagentMl * density, diluentMl: finalMl - reagentMl };
};
