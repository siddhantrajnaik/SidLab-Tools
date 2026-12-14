// Ionic strength and Davies activity coefficients.
//
//   I = ½ Σ cᵢ zᵢ²                     (Lewis & Randall 1921; Atkins, Physical Chemistry)
//   log10 γ = −A z² ( √I / (1 + √I) − 0.3 I )   (Davies 1962, Ion Association,
//                                       Butterworths, London, pp. 37–53)
// A = 0.509 (mol/kg)^-1/2 at 25 °C: the Debye–Hückel slope for the base-10 (log10) form in
// water, as given in the Debye–Hückel article (en.wikipedia.org/wiki/Debye–Hückel_equation).
// The Davies equation is an empirical extension of Debye–Hückel for I up to about 0.5 M;
// for 1:1 electrolytes it is within about 2 % at 0.1 M and it is poorer for multiply
// charged ions and where ion pairs form (Mg²⁺/SO₄²⁻, phosphate with divalent cations).
// Tabulated Debye–Hückel and Davies results for 0–100 °C: Hamer, NSRDS-NBS 24 (1968).
// Concentrations here are molar (mol/L); the equations are strictly in molality, which
// differs by under 1 % for dilute aqueous solutions.

export const DAVIES_A_25C = 0.509;
export const DAVIES_C = 0.3;
export const DAVIES_VALID_UP_TO = 0.5;

export interface Ion {
  /** Concentration in mol/L. */
  conc: number;
  /** Signed charge number. */
  charge: number;
}

export const ionicStrength = (ions: Ion[]): number =>
  0.5 * ions.reduce((sum, i) => sum + i.conc * i.charge * i.charge, 0);

export const daviesLog10Gamma = (charge: number, I: number, A = DAVIES_A_25C): number => {
  if (!(I >= 0)) return NaN;
  const s = Math.sqrt(I);
  return -A * charge * charge * (s / (1 + s) - DAVIES_C * I);
};

export const daviesGamma = (charge: number, I: number, A = DAVIES_A_25C): number =>
  Math.pow(10, daviesLog10Gamma(charge, I, A));

export interface Salt {
  id: string;
  label: string;
  /** Ions released per formula unit: count and signed charge. */
  ions: { name: string; count: number; charge: number }[];
}

// Strong electrolytes that dissociate completely at the stated stoichiometry. Weak acids,
// buffers (phosphate, Tris, HEPES) are not here because their ionic strength depends on
// pH; enter their ions by hand from the species concentrations.
export const SALTS: Salt[] = [
  { id: 'NaCl', label: 'NaCl', ions: [{ name: 'Na+', count: 1, charge: 1 }, { name: 'Cl-', count: 1, charge: -1 }] },
  { id: 'KCl', label: 'KCl', ions: [{ name: 'K+', count: 1, charge: 1 }, { name: 'Cl-', count: 1, charge: -1 }] },
  { id: 'MgCl2', label: 'MgCl2', ions: [{ name: 'Mg2+', count: 1, charge: 2 }, { name: 'Cl-', count: 2, charge: -1 }] },
  { id: 'CaCl2', label: 'CaCl2', ions: [{ name: 'Ca2+', count: 1, charge: 2 }, { name: 'Cl-', count: 2, charge: -1 }] },
  { id: 'Na2SO4', label: 'Na2SO4', ions: [{ name: 'Na+', count: 2, charge: 1 }, { name: 'SO42-', count: 1, charge: -2 }] },
  { id: 'MgSO4', label: 'MgSO4', ions: [{ name: 'Mg2+', count: 1, charge: 2 }, { name: 'SO42-', count: 1, charge: -2 }] },
  { id: 'NH42SO4', label: '(NH4)2SO4', ions: [{ name: 'NH4+', count: 2, charge: 1 }, { name: 'SO42-', count: 1, charge: -2 }] },
  { id: 'NaOAc', label: 'Sodium acetate', ions: [{ name: 'Na+', count: 1, charge: 1 }, { name: 'acetate-', count: 1, charge: -1 }] },
  { id: 'HCl', label: 'HCl', ions: [{ name: 'H+', count: 1, charge: 1 }, { name: 'Cl-', count: 1, charge: -1 }] },
  { id: 'NaOH', label: 'NaOH', ions: [{ name: 'Na+', count: 1, charge: 1 }, { name: 'OH-', count: 1, charge: -1 }] },
];

/** Expand salts (concentration in mol/L of formula units) into individual ions. */
export const ionsFromSalts = (rows: { saltId: string; conc: number }[]): (Ion & { name: string })[] => {
  const out: (Ion & { name: string })[] = [];
  for (const r of rows) {
    const salt = SALTS.find(s => s.id === r.saltId);
    if (!salt || !(r.conc > 0)) continue;
    for (const ion of salt.ions) out.push({ name: ion.name, conc: r.conc * ion.count, charge: ion.charge });
  }
  return out;
};
