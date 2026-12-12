// Set-up for a NEBridge Golden Gate Assembly reaction (NEB #E1601 BsaI-HFv2, #E1602 BsmBI-v2).
//
// Primary source: NEB, "NEBridge Golden Gate Assembly Kit (BsaI-HFv2) Instruction Manual"
// (NEB #E1601, manual version 2.0), https://www.neb.com/-/media/nebus/files/manuals/manuale1601.pdf
// Golden Gate Assembly Reaction table and FAQs:
//   Destination plasmid        0.05 pmol  (pGGAselect = 2,220 bp = 75 ng = 0.05 pmol)
//   Inserts, precloned         0.05 pmol each
//   Inserts, amplicon form     1:1 molar ratio (insert:vector) — "similar assembly efficiency
//                              to precloned inserts (using 0.05 pmol of each plasmid) for most assemblies"
//   T4 DNA Ligase Buffer (10X) 2 µl
//   Golden Gate Enzyme Mix     1 µl for assemblies <= 10 inserts; 2 µl for > 10 inserts
//   Nuclease-free H2O          to 20 µl  (may be raised to 25 µl if DNA volumes require, +0.5 µl buffer)
//   Unpurified single amplicon: insert volume must be 1 µl or less (FAQ Q9)
//   Multiple-insert amplicons must be spin-column purified (Insert Considerations, FAQ Q7)
//   pmol -> mass uses NEB's NEBioCalculator convention of 650 g/mol per bp (same as lib/gibson.ts).
//
// Secondary source for the molar ratio (shown as an option, not averaged with NEB's 1:1):
//   Addgene, "Plant MoClo kit protocols" and "Tips and Tricks for Using Golden Gate Modular
//   Cloning (MoClo)" (https://blog.addgene.org/tips-and-tricks-for-using-golden-gate-modular-cloning-moclo):
//   recommend a 2:1 insert:acceptor molar ratio as the starting point, raised to 3:1 for more
//   difficult assemblies. These are a different lab's recommendation, not NEB's.

import { pmolFromNg, ngFromPmol, DNA_MW_PER_BP } from './gibson';

export { pmolFromNg, ngFromPmol, DNA_MW_PER_BP };

export const REACTION_UL = 20;
export const LIGASE_BUFFER_UL = 2; // T4 DNA Ligase Buffer (10X)
export const ENZYME_MIX_SMALL_UL = 1; // <= 10 inserts
export const ENZYME_MIX_LARGE_UL = 2; // > 10 inserts
export const ENZYME_MIX_INSERT_THRESHOLD = 10;
export const NEB_PMOL_EACH = 0.05; // destination plasmid and each precloned insert
export const UNPURIFIED_SINGLE_MAX_UL = 1; // FAQ Q9

// pGGAselect destination plasmid, used for the default/example vector amount.
export const PGGASELECT_BP = 2220;
export const PGGASELECT_NG_FOR_005_PMOL = 75; // NEB: 75 ng pGGAselect = 0.05 pmol

export interface RatioOption {
  id: string;
  label: string;
  ratio: number; // insert:vector molar ratio
  source: string;
}
// Each source's own value; never averaged (CLAUDE.md: show each, don't invent a middle number).
export const RATIO_OPTIONS: RatioOption[] = [
  { id: 'neb-1-1', label: '1:1 equimolar', ratio: 1, source: 'NEB E1601 (0.05 pmol each)' },
  { id: 'addgene-2-1', label: '2:1', ratio: 2, source: 'Addgene MoClo (starting point)' },
  { id: 'addgene-3-1', label: '3:1', ratio: 3, source: 'Addgene MoClo (difficult assemblies)' },
];

export type InsertKind = 'precloned' | 'amplicon';

export interface VectorInput {
  length: number;
  concNgUl: number;
  amount: number;
  unit: 'pmol' | 'ng';
}
export interface InsertInput {
  length: number;
  concNgUl: number;
  kind: InsertKind;
  purified: boolean;
}
export interface Fragment {
  name: string;
  role: 'vector' | 'insert';
  length: number;
  ratio: number; // relative to the vector (vector = 1)
  pmol: number;
  ng: number;
  volumeUl: number;
}
export interface Plan {
  fragments: Fragment[];
  insertRatio: number;
  totalPmol: number;
  ligaseBufferUl: number;
  enzymeMixUl: number;
  totalDnaUl: number;
  reagentUl: number; // buffer + enzyme
  waterUl: number;
  reactionUl: number; // 20, or 25 if the DNA does not fit in 20
  cycling: string;
  warnings: string[];
  error?: string;
}

// NEB manual, "Suggested Assembly Protocol" by insert number.
export const cyclingFor = (insertCount: number): string => {
  if (insertCount <= 1) return '37 °C 5 min (cloning) or 37 °C 1 hr (library) -> 60 °C 5 min';
  if (insertCount <= 10) return '(37 °C 1 min -> 16 °C 1 min) x 30 -> 60 °C 5 min';
  return '(37 °C 5 min -> 16 °C 5 min) x 30 -> 60 °C 5 min';
};

const fail = (error: string): Plan => ({
  fragments: [], insertRatio: NaN, totalPmol: NaN, ligaseBufferUl: LIGASE_BUFFER_UL,
  enzymeMixUl: ENZYME_MIX_SMALL_UL, totalDnaUl: NaN, reagentUl: NaN, waterUl: NaN,
  reactionUl: REACTION_UL, cycling: '', warnings: [], error,
});

export const planGoldenGate = (input: {
  vector: VectorInput;
  inserts: InsertInput[];
  insertRatio: number;
}): Plan => {
  const { vector, inserts, insertRatio } = input;
  const ok = (x: number) => Number.isFinite(x) && x > 0;
  if (inserts.length < 1) return fail('Add at least one insert.');
  if (!ok(vector.length) || !ok(vector.concNgUl) || !ok(vector.amount))
    return fail('Enter the destination vector length, concentration and amount.');
  if (inserts.some(i => !ok(i.length) || !ok(i.concNgUl)))
    return fail('Enter the length and concentration of every insert.');
  if (!ok(insertRatio)) return fail('Choose an insert:vector molar ratio.');

  const vPmol = vector.unit === 'pmol' ? vector.amount : pmolFromNg(vector.amount, vector.length);
  const make = (name: string, role: 'vector' | 'insert', length: number, conc: number, ratio: number): Fragment => {
    const pmol = vPmol * ratio;
    const ng = ngFromPmol(pmol, length);
    return { name, role, length, ratio, pmol, ng, volumeUl: ng / conc };
  };

  const fragments: Fragment[] = [make('Destination vector', 'vector', vector.length, vector.concNgUl, 1)];
  inserts.forEach((ins, i) => fragments.push(make(`Insert ${i + 1}`, 'insert', ins.length, ins.concNgUl, insertRatio)));

  const insertCount = inserts.length;
  const enzymeMixUl = insertCount > ENZYME_MIX_INSERT_THRESHOLD ? ENZYME_MIX_LARGE_UL : ENZYME_MIX_SMALL_UL;
  const reagentUl = LIGASE_BUFFER_UL + enzymeMixUl;
  const totalPmol = fragments.reduce((s, f) => s + f.pmol, 0);
  const totalDnaUl = fragments.reduce((s, f) => s + f.volumeUl, 0);

  const warnings: string[] = [];
  // Single unpurified amplicon insert must be <= 1 µl (FAQ Q9).
  if (insertCount === 1 && inserts[0].kind === 'amplicon' && !inserts[0].purified && fragments[1].volumeUl > UNPURIFIED_SINGLE_MAX_UL) {
    warnings.push(`The unpurified amplicon insert is ${fragments[1].volumeUl.toPrecision(2)} µL; NEB says keep an unpurified single amplicon to 1 µL or less, or purify it first.`);
  }
  // Multiple-insert amplicons must be purified.
  if (insertCount > 1 && inserts.some(i => i.kind === 'amplicon' && !i.purified)) {
    warnings.push('For multiple-insert assemblies NEB requires amplicon inserts to be spin-column purified.');
  }

  // Reaction is 20 µl; NEB allows raising it to 25 µl (with +0.5 µl buffer) if DNA volumes need it.
  let reactionUl = REACTION_UL;
  let ligaseBufferUl = LIGASE_BUFFER_UL;
  let waterUl = REACTION_UL - reagentUl - totalDnaUl;
  if (waterUl < 0) {
    reactionUl = 25;
    ligaseBufferUl = LIGASE_BUFFER_UL + 0.5; // note 6
    waterUl = reactionUl - (ligaseBufferUl + enzymeMixUl) - totalDnaUl;
    if (waterUl < 0) {
      return {
        fragments, insertRatio, totalPmol, ligaseBufferUl, enzymeMixUl, totalDnaUl,
        reagentUl: ligaseBufferUl + enzymeMixUl, waterUl, reactionUl, cycling: cyclingFor(insertCount), warnings,
        error: `The DNA comes to ${totalDnaUl.toPrecision(3)} µL, more than fits even in a 25 µL reaction. Concentrate the fragments or lower the input amounts.`,
      };
    }
    warnings.push('The DNA does not fit in 20 µL, so the reaction is scaled to 25 µL with 2.5 µL of 10X T4 DNA Ligase Buffer (NEB note 6).');
  }

  return {
    fragments, insertRatio, totalPmol, ligaseBufferUl, enzymeMixUl, totalDnaUl,
    reagentUl: ligaseBufferUl + enzymeMixUl, waterUl, reactionUl, cycling: cyclingFor(insertCount), warnings,
  };
};
