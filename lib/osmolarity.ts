// Ideal (calculated) osmolarity of a solution from its solutes, and, where a coefficient can
// be cited, an estimate of the osmolality an osmometer would actually read.
//
// Ideal osmolarity = sum over solutes of (molar concentration x i), where i is the number of
// osmotically active particles each formula unit dissociates into (the van 't Hoff factor).
//   van 't Hoff / osmotic pressure: pi = i * M * R * T.
// Sources for the definition and the worked examples:
//   - D.U. Silverthorn / UBC "How do you calculate osmolarity?" teaching table of dissociation
//     numbers n: https://www.zoology.ubc.ca/~biomania/tutorial/solut2014/pl01itbl.htm
//     (NaCl 2, KCl 2, CaCl2 3, MgCl2 3, Na2SO4 3, MgSO4 2, glucose 1, sucrose 1, ...).
//   - Deranged Physiology (CICM), "Osmolarity, osmolality, tonicity and the reflection coefficient":
//     calculated osmolality of normal saline = 300 mOsm (150 Na + 150 Cl) but measured = 286 mOsm;
//     osmotic coefficient (measured / ideal) is < 1 for electrolytes and approaches 1 as the
//     solution becomes more dilute.
//     https://derangedphysiology.com/main/cicm-primary-exam/body-fluids-and-electrolytes/Chapter-012/osmolarity-osmolality-tonicity-and-reflection-coefficient
//
// A real salt's measured osmolality is LOWER than the ideal value because interionic attraction
// makes the ions less than fully independent. The ratio is the (practical, molal) osmotic
// coefficient phi = measured / ideal. Only applied here for solutes with a citable phi.
//
// Osmotic coefficients at 0.1 mol/kg, 25 C (isopiestic reference values, R.A. Robinson and
// R.H. Stokes, "Electrolyte Solutions", 2nd ed., Appendix 8.10; NaCl 0.1 m value 0.932 is quoted
// by Guggenheim & Turgeon, Trans. Faraday Soc. 51 (1955) 747). phi is concentration dependent,
// so these 0.1 m values are approximate away from ~0.1 mol/L; they are shown with that caveat.
//
// phi is given here ONLY for the two 1:1 electrolytes whose 0.1 m values are firmly cited
// (NaCl, KCl) and for nonelectrolytes, where phi approaches 1 in dilute solution. Divalent salts
// (CaCl2, MgCl2, MgSO4, phosphates) are left without a phi rather than carry a half-remembered
// number whose concentration dependence is steep; for those the tool reports ideal osmolarity only.

export interface Solute {
  id: string;
  name: string;
  formula: string;
  i: number; // dissociated particles per formula unit (van 't Hoff factor, complete dissociation)
  phi?: number; // practical osmotic coefficient at 0.1 mol/kg, 25 C, where citable
  phiNote?: string;
}

// i values are the stoichiometric particle counts (UBC table above / standard chemistry).
// phi given only where a primary value exists; left undefined otherwise rather than guessed.
export const SOLUTES: Solute[] = [
  { id: 'nacl', name: 'Sodium chloride', formula: 'NaCl', i: 2, phi: 0.932, phiNote: 'Robinson & Stokes, 0.1 m, 25 C' },
  { id: 'kcl', name: 'Potassium chloride', formula: 'KCl', i: 2, phi: 0.927, phiNote: 'Robinson & Stokes, 0.1 m, 25 C' },
  { id: 'cacl2', name: 'Calcium chloride', formula: 'CaCl2', i: 3 },
  { id: 'mgcl2', name: 'Magnesium chloride', formula: 'MgCl2', i: 3 },
  { id: 'mgso4', name: 'Magnesium sulfate', formula: 'MgSO4', i: 2 },
  { id: 'kh2po4', name: 'Monopotassium phosphate', formula: 'KH2PO4', i: 2 },
  { id: 'na2hpo4', name: 'Disodium phosphate', formula: 'Na2HPO4', i: 3 },
  { id: 'nahco3', name: 'Sodium bicarbonate', formula: 'NaHCO3', i: 2 },
  { id: 'na2so4', name: 'Sodium sulfate', formula: 'Na2SO4', i: 3 },
  { id: 'nh4cl', name: 'Ammonium chloride', formula: 'NH4Cl', i: 2 },
  { id: 'glucose', name: 'Glucose', formula: 'C6H12O6', i: 1, phi: 1.0, phiNote: 'nonelectrolyte; phi ~ 1 in dilute solution' },
  { id: 'sucrose', name: 'Sucrose', formula: 'C12H22O11', i: 1, phi: 1.0, phiNote: 'nonelectrolyte; phi ~ 1 in dilute solution' },
  { id: 'glycerol', name: 'Glycerol', formula: 'C3H8O3', i: 1, phi: 1.0, phiNote: 'nonelectrolyte; phi ~ 1 in dilute solution' },
  { id: 'mannitol', name: 'Mannitol', formula: 'C6H14O6', i: 1, phi: 1.0, phiNote: 'nonelectrolyte; phi ~ 1 in dilute solution' },
  { id: 'urea', name: 'Urea', formula: 'CH4N2O', i: 1, phi: 1.0, phiNote: 'nonelectrolyte; phi ~ 1 in dilute solution' },
];

export const soluteById = (id: string): Solute | undefined => SOLUTES.find(s => s.id === id);

export interface Component {
  name: string;
  concM: number; // mol/L
  i: number;
  phi?: number;
}
export interface ComponentResult {
  name: string;
  concM: number;
  i: number;
  idealOsmol: number; // particles per litre contributed = concM * i (Osm/L)
  phi?: number;
  osmolalityContribution?: number; // concM * i * phi, Osm/L, only when phi is known
}
export interface OsmResult {
  components: ComponentResult[];
  idealOsmol: number; // Osm/L
  idealMosmol: number; // mOsm/L
  // Estimated osmolality (what an osmometer reads) is given ONLY when every contributing solute
  // has a citable osmotic coefficient; otherwise null, because mixing cited and assumed phi
  // would be inventing a number.
  estimatedOsmolality: number | null; // Osm/kg (approx)
  estimatedMosmolality: number | null; // mOsm/kg
  uncitedSolutes: string[]; // contributing solutes without a citable phi
  error?: string;
}

export const osmolarity = (components: Component[]): OsmResult => {
  const active = components.filter(c => Number.isFinite(c.concM) && c.concM > 0 && Number.isFinite(c.i) && c.i > 0);
  if (active.length === 0) {
    return {
      components: [], idealOsmol: NaN, idealMosmol: NaN,
      estimatedOsmolality: null, estimatedMosmolality: null, uncitedSolutes: [],
      error: 'Add at least one solute with a positive concentration.',
    };
  }

  const comp: ComponentResult[] = active.map(c => {
    const idealOsmol = c.concM * c.i;
    const hasPhi = Number.isFinite(c.phi as number) && (c.phi as number) > 0;
    return {
      name: c.name, concM: c.concM, i: c.i, idealOsmol,
      phi: hasPhi ? c.phi : undefined,
      // phi is a molal coefficient applied to a molar concentration; the two agree in dilute
      // aqueous solution (mol/L approx mol/kg), which is why the UI marks this approximate.
      osmolalityContribution: hasPhi ? idealOsmol * (c.phi as number) : undefined,
    };
  });

  const idealOsmol = comp.reduce((s, c) => s + c.idealOsmol, 0);
  const uncitedSolutes = comp.filter(c => c.phi === undefined).map(c => c.name);
  const allHavePhi = uncitedSolutes.length === 0;
  const estimatedOsmolality = allHavePhi ? comp.reduce((s, c) => s + (c.osmolalityContribution as number), 0) : null;

  return {
    components: comp,
    idealOsmol,
    idealMosmol: idealOsmol * 1000,
    estimatedOsmolality,
    estimatedMosmolality: estimatedOsmolality === null ? null : estimatedOsmolality * 1000,
    uncitedSolutes,
  };
};
