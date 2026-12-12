/**
 * Transfection set-up planner — reproduces ONE named manufacturer protocol's reagent
 * table and scales it by well count. This is not a general transfection formula; it is a
 * transcription of Thermo Fisher's published per-vessel amounts for Lipofectamine 3000.
 *
 * PRIMARY SOURCES (both Thermo Fisher Scientific, numbers taken verbatim):
 *
 *  [1] Lipofectamine 3000 Reagent Protocol, User Guide.
 *      Publication No. MAN0009872 Rev C.0 (Document Part No. 100022234), 10 Feb 2016.
 *      https://assets.thermofisher.com/TFS-Assets/LSG/manuals/lipofectamine3000_protocol.pdf
 *      Core "Transfection Amounts" table: 96-well, 24-well, 6-well.
 *
 *  [2] "Scaling Up or Down Lipofectamine 3000 Reagent Transfections" scaling table.
 *      https://assets.thermofisher.com/TFS-Assets/LSG/manuals/lipofectamine3000_scaling.pdf
 *      Extends the same reagent amounts to 48-well, 12-well, 60 mm, 10 cm, T75, T175.
 *
 * The two documents agree exactly for the formats they share (96/24/6-well), so [2] is a
 * consistent extension of [1]. Where [2] prints a DNA (and P3000) RANGE for the larger
 * vessels (e.g. 60 mm = 5.5–11 µg) the range is kept as published and never collapsed to a
 * midpoint — a scaled range stays a range.
 *
 * All amounts are PER WELL / per vessel. The planner multiplies them by the number of
 * wells and an optional pipetting overage; it does not re-derive anything.
 *
 * Lipofectamine 3000 is dose-optimised: the protocol gives a low and a high volume to test
 * for every format. Both are kept; neither is picked as "the" amount.
 */

/**
 * P3000 Reagent rule, from MAN0009872 [1]: the DNA master-mix row is labelled
 * "P3000 Reagent (2 µL/µg DNA)". Every vessel's P3000 figure equals 2 × its DNA figure.
 */
export const P3000_UL_PER_UG_DNA = 2;

export interface TransfectionVessel {
  id: string;
  name: string;
  /** True when the vessel appears in the core protocol table [1]; false = scaling guide [2] only. */
  coreProtocol: boolean;
  /** Growth / plating medium per well, mL ([2] "Vol. Growth Medium"). */
  growthMediumMl: number;
  /**
   * Opti-MEM to dilute ONE side (DNA or Lipofectamine) per well, µL.
   * [2] prints this as "Vol. Opti-MEM for complexing = 2 × X µL": X for the DNA tube and
   * X for the Lipofectamine tube, which combine 1:1 into the DNA-lipid complex.
   */
  optiMemPerSideUl: number;
  /** µg DNA per well, [lo, hi]; lo === hi for the fixed-amount plate formats. */
  dnaUg: [number, number];
  /** µL P3000 per well, [lo, hi]; equals 2 × dnaUg. */
  p3000Ul: [number, number];
  /** Low Lipofectamine 3000 dose per well, µL (optimisation). */
  lipoLowUl: number;
  /** High Lipofectamine 3000 dose per well, µL (optimisation). */
  lipoHighUl: number;
  /** Published multiplication factor relative to the 24-well format ([2], 24-well = 1.00). */
  factor: number;
}

export const LIPO3000_VESSELS: TransfectionVessel[] = [
  // From MAN0009872 [1] AND the scaling guide [2] (both identical for these three):
  { id: 'well96', name: '96-well', coreProtocol: true, growthMediumMl: 0.1, optiMemPerSideUl: 5, dnaUg: [0.1, 0.1], p3000Ul: [0.2, 0.2], lipoLowUl: 0.15, lipoHighUl: 0.3, factor: 0.17 },
  { id: 'well24', name: '24-well', coreProtocol: true, growthMediumMl: 0.5, optiMemPerSideUl: 25, dnaUg: [0.5, 0.5], p3000Ul: [1, 1], lipoLowUl: 0.75, lipoHighUl: 1.5, factor: 1.0 },
  { id: 'well6', name: '6-well', coreProtocol: true, growthMediumMl: 2, optiMemPerSideUl: 125, dnaUg: [2.5, 2.5], p3000Ul: [5, 5], lipoLowUl: 3.75, lipoHighUl: 7.5, factor: 5.0 },
  // Scaling guide [2] only:
  { id: 'well48', name: '48-well', coreProtocol: false, growthMediumMl: 0.25, optiMemPerSideUl: 12.5, dnaUg: [0.25, 0.25], p3000Ul: [0.5, 0.5], lipoLowUl: 0.37, lipoHighUl: 0.75, factor: 0.5 },
  { id: 'well12', name: '12-well', coreProtocol: false, growthMediumMl: 1, optiMemPerSideUl: 50, dnaUg: [1, 1], p3000Ul: [2, 2], lipoLowUl: 1.5, lipoHighUl: 3, factor: 2.0 },
  { id: 'dish60', name: '60 mm dish', coreProtocol: false, growthMediumMl: 5, optiMemPerSideUl: 250, dnaUg: [5.5, 11], p3000Ul: [11, 22], lipoLowUl: 8.25, lipoHighUl: 16.5, factor: 11.05 },
  { id: 'dish100', name: '10 cm dish', coreProtocol: false, growthMediumMl: 10, optiMemPerSideUl: 500, dnaUg: [14, 28], p3000Ul: [28, 56], lipoLowUl: 21.7, lipoHighUl: 43.4, factor: 28.95 },
  { id: 't75', name: 'T75 flask', coreProtocol: false, growthMediumMl: 15, optiMemPerSideUl: 750, dnaUg: [20, 40], p3000Ul: [40, 80], lipoLowUl: 29.6, lipoHighUl: 59.2, factor: 39.47 },
  { id: 't175', name: 'T175 flask', coreProtocol: false, growthMediumMl: 35, optiMemPerSideUl: 1750, dnaUg: [46, 90], p3000Ul: [92, 180], lipoLowUl: 69, lipoHighUl: 138, factor: 92.11 },
];

export const lipo3000VesselById = (id: string): TransfectionVessel | undefined =>
  LIPO3000_VESSELS.find(v => v.id === id);

const finite = (n: number): number => (Number.isFinite(n) ? n : 0);

const scaleRange = (range: [number, number], k: number): [number, number] =>
  [finite(range[0] * k), finite(range[1] * k)];

export interface TransfectionPlanInput {
  vesselId: string;
  /** Number of wells / dishes / flasks to set up. */
  wells: number;
  /** Extra volume made up to cover pipetting losses, %. Applied to the whole plan. */
  overagePercent?: number;
}

export interface TransfectionPlan {
  vessel: TransfectionVessel;
  /** Wells requested, as entered (non-negative integer). */
  wells: number;
  overagePercent: number;
  /** Effective number of reactions = wells × (1 + overage/100); may be fractional. */
  reactions: number;

  dnaUgPerWell: [number, number];
  dnaUgTotal: [number, number];

  p3000UlPerWell: [number, number];
  p3000UlTotal: [number, number];

  /** Opti-MEM to dilute DNA (one tube). */
  optiMemDnaUlPerWell: number;
  optiMemDnaUlTotal: number;

  /** Opti-MEM to dilute Lipofectamine 3000 (one tube). */
  optiMemLipoUlPerWell: number;
  optiMemLipoUlTotal: number;

  lipoLowUlPerWell: number;
  lipoLowUlTotal: number;
  lipoHighUlPerWell: number;
  lipoHighUlTotal: number;

  growthMediumMlPerWell: number;
  growthMediumMlTotal: number;
}

/**
 * Scale a vessel's published per-well amounts to a whole plate. Nothing is derived beyond
 * multiplying by the number of reactions; the per-well figures are the manufacturer's.
 */
export const transfectionPlan = (input: TransfectionPlanInput): TransfectionPlan | null => {
  const vessel = lipo3000VesselById(input.vesselId);
  if (!vessel) return null;

  const wells = Math.max(0, Math.floor(input.wells));
  const overagePercent = Math.max(0, input.overagePercent ?? 0);
  const reactions = finite(wells * (1 + overagePercent / 100));

  return {
    vessel,
    wells,
    overagePercent,
    reactions,

    dnaUgPerWell: vessel.dnaUg,
    dnaUgTotal: scaleRange(vessel.dnaUg, reactions),

    p3000UlPerWell: vessel.p3000Ul,
    p3000UlTotal: scaleRange(vessel.p3000Ul, reactions),

    optiMemDnaUlPerWell: vessel.optiMemPerSideUl,
    optiMemDnaUlTotal: finite(vessel.optiMemPerSideUl * reactions),

    optiMemLipoUlPerWell: vessel.optiMemPerSideUl,
    optiMemLipoUlTotal: finite(vessel.optiMemPerSideUl * reactions),

    lipoLowUlPerWell: vessel.lipoLowUl,
    lipoLowUlTotal: finite(vessel.lipoLowUl * reactions),
    lipoHighUlPerWell: vessel.lipoHighUl,
    lipoHighUlTotal: finite(vessel.lipoHighUl * reactions),

    growthMediumMlPerWell: vessel.growthMediumMl,
    growthMediumMlTotal: finite(vessel.growthMediumMl * reactions),
  };
};
