// Set-up for NEBuilder HiFi DNA Assembly (and, by the same rules, NEB Gibson Assembly reactions).
//
// Source: NEB, NEBuilder HiFi DNA Assembly Cloning Kit manual (E5520) / Master Mix manual (E2621),
// "Optimal Quantities" and "HiFi DNA Assembly Protocol" (https://www.neb.com/en/protocols/2014/11/26/nebuilder-hifi-dna-assembly-reaction-protocol).
//   pmol = (weight in ng) x 1,000 / (base pairs x 650 daltons)
//   2-3 fragments: vector:insert 1:2, 0.03-0.2 pmol total, 50 C for 15 min
//   4-6 fragments: equimolar (suggested 0.05 pmol each), 0.2-0.5 pmol total, 50 C for 60 min
//   20 uL reaction = 10 uL master mix + DNA + water to 20 uL
//   Optimised cloning is 50-100 ng vector with 2-fold molar excess of each insert; 5-fold for inserts under 200 bp.
//   Unpurified PCR product should not exceed 20% of the reaction volume.
// "Fragments" counts every piece, vector included, as in NEB's "2-3 fragment" and "4-6 fragment" columns.

export const DNA_MW_PER_BP = 650; // NEB's value for this formula (other tools in the app use 660)
export const REACTION_UL = 20;
export const MASTER_MIX_UL = 10;
export const DNA_MAX_UL = REACTION_UL - MASTER_MIX_UL;
export const PCR_MAX_FRACTION = 0.2;
export const SMALL_INSERT_BP = 200;
export const SMALL_INSERT_RATIO = 5;

export const pmolFromNg = (ng: number, bp: number): number =>
  !(bp > 0) || !(ng >= 0) ? NaN : (ng * 1000) / (bp * DNA_MW_PER_BP);
export const ngFromPmol = (pmol: number, bp: number): number =>
  !(bp > 0) || !(pmol >= 0) ? NaN : (pmol * bp * DNA_MW_PER_BP) / 1000;

export interface Mode {
  pieces: '2-3' | '4-6';
  insertRatio: number | null; // molar excess of each insert over the vector; null = equimolar
  totalPmolMin: number;
  totalPmolMax: number;
  minutes: number;
  overlapBp: string;
}

const LOW: Mode = { pieces: '2-3', insertRatio: 2, totalPmolMin: 0.03, totalPmolMax: 0.2, minutes: 15, overlapBp: '15-20' };
const HIGH: Mode = { pieces: '4-6', insertRatio: null, totalPmolMin: 0.2, totalPmolMax: 0.5, minutes: 60, overlapBp: '20-30' };

export interface InsertInput { length: number; concNgUl: number; unpurifiedPcr: boolean }
export interface VectorInput { length: number; concNgUl: number; amount: number; unit: 'ng' | 'pmol' }
export interface Fragment {
  name: string; length: number; ratio: number; pmol: number; ng: number; volumeUl: number; unpurifiedPcr: boolean;
}
export interface Plan {
  mode: Mode;
  fragments: Fragment[];
  totalPmol: number;
  totalDnaUl: number;
  waterUl: number;
  warnings: string[];
  error?: string;
}

const EMPTY_MODE = LOW;
const fail = (error: string): Plan => ({ mode: EMPTY_MODE, fragments: [], totalPmol: NaN, totalDnaUl: NaN, waterUl: NaN, warnings: [], error });

export const planAssembly = (input: { vector: VectorInput; inserts: InsertInput[] }): Plan => {
  const { vector, inserts } = input;
  const pieces = inserts.length + 1;
  if (inserts.length < 1) return fail('Add at least one insert.');
  if (pieces > 6) return fail("NEB's recommended amounts cover up to 6 fragments including the vector.");
  const ok = (x: number) => Number.isFinite(x) && x > 0;
  if (!ok(vector.length) || !ok(vector.concNgUl) || !ok(vector.amount)) return fail('Enter the vector length, concentration and amount.');
  if (inserts.some(i => !ok(i.length) || !ok(i.concNgUl))) return fail('Enter the length and concentration of every insert.');

  const mode = pieces <= 3 ? LOW : HIGH;
  const vPmol = vector.unit === 'pmol' ? vector.amount : pmolFromNg(vector.amount, vector.length);
  const make = (name: string, length: number, conc: number, ratio: number, pcr: boolean): Fragment => {
    const pmol = vPmol * ratio;
    const ng = ngFromPmol(pmol, length);
    return { name, length, ratio, pmol, ng, volumeUl: ng / conc, unpurifiedPcr: pcr };
  };
  const fragments: Fragment[] = [make('Vector', vector.length, vector.concNgUl, 1, false)];
  inserts.forEach((ins, i) => {
    let ratio = mode.insertRatio ?? 1;
    if (mode.insertRatio !== null && ins.length < SMALL_INSERT_BP) ratio = SMALL_INSERT_RATIO;
    fragments.push(make(`Insert ${i + 1}`, ins.length, ins.concNgUl, ratio, ins.unpurifiedPcr));
  });

  const totalPmol = fragments.reduce((s, f) => s + f.pmol, 0);
  const totalDnaUl = fragments.reduce((s, f) => s + f.volumeUl, 0);
  const waterUl = DNA_MAX_UL - totalDnaUl;
  const warnings: string[] = [];
  if (totalPmol < mode.totalPmolMin || totalPmol > mode.totalPmolMax) {
    warnings.push(`Total ${totalPmol.toPrecision(2)} pmol is outside NEB's ${mode.totalPmolMin}-${mode.totalPmolMax} pmol for ${mode.pieces} fragments.`);
  }
  const pcrUl = fragments.filter(f => f.unpurifiedPcr).reduce((s, f) => s + f.volumeUl, 0);
  if (pcrUl > PCR_MAX_FRACTION * REACTION_UL) {
    warnings.push(`Unpurified PCR product is ${pcrUl.toPrecision(2)} µL; NEB says keep it to 20% of the reaction (${PCR_MAX_FRACTION * REACTION_UL} µL) or purify it.`);
  }
  if (totalDnaUl > DNA_MAX_UL) {
    return { mode, fragments, totalPmol, totalDnaUl, waterUl, warnings, error: `The DNA comes to ${totalDnaUl.toPrecision(3)} µL, over the ${DNA_MAX_UL} µL left after 10 µL of master mix. Concentrate the fragments or lower the vector amount.` };
  }
  return { mode, fragments, totalPmol, totalDnaUl, waterUl, warnings };
};
