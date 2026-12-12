// General serial dilution planner. (qPCR standards with copy-number input live in
// lib/copynumber.ts; this one works in any concentration unit.)
//
// Scheme: tube 1 is made from the stock, tube k from tube k-1. Every transfer is the same
// volume t into t × (fold − 1) of diluent, so each tube holds t × fold after mixing and
// is 1/fold as concentrated as its source. After tube k+1 has been made, tube k keeps
// t × (fold − 1). The last tube is not sampled by a further step and keeps all t × fold.
//   C_k = C_0 / fold^k          (the definition of a serial dilution: each tube is 1/fold of the previous)
//   fold = (C_start / C_end)^(1/steps)   for a series covering a stated range.

export interface SerialStep {
  tube: number;
  concentration: number;
  /** Cumulative dilution factor relative to the stock. */
  totalFold: number;
  transferUl: number;
  diluentUl: number;
  /** Volume in the tube after mixing. */
  mixedUl: number;
  /** Volume left once the next tube has been made from it. */
  leftUl: number;
  tooSmall: boolean;
  lowVolume: boolean;
}

export interface SerialPlan {
  steps: SerialStep[];
  totalDiluentUl: number;
  stockUl: number;
  error?: string;
}

export interface SerialInput {
  stockConc: number;
  fold: number;
  tubes: number;
  transferUl: number;
  /** Volume wanted in each tube for use, µL; tubes with less left are flagged. 0 = no check. */
  neededUl?: number;
  /** Transfers below this are flagged, µL. */
  minTransferUl?: number;
}

export const MAX_TUBES = 30;

export const serialPlan = (inp: SerialInput): SerialPlan => {
  const empty = (error: string): SerialPlan => ({ steps: [], totalDiluentUl: 0, stockUl: 0, error });
  const { stockConc, fold, tubes, transferUl } = inp;
  const minT = inp.minTransferUl ?? 1;
  const needed = inp.neededUl ?? 0;
  if (!(stockConc > 0)) return empty('Enter the stock concentration.');
  if (!(fold > 1)) return empty('The dilution factor must be above 1.');
  if (!Number.isInteger(tubes) || tubes < 1 || tubes > MAX_TUBES) return empty(`Number of tubes must be a whole number from 1 to ${MAX_TUBES}.`);
  if (!(transferUl > 0)) return empty('Enter the transfer volume.');

  const mixed = transferUl * fold;
  const diluent = transferUl * (fold - 1);
  const steps: SerialStep[] = [];
  for (let k = 1; k <= tubes; k++) {
    const left = k < tubes ? mixed - transferUl : mixed;
    steps.push({
      tube: k,
      concentration: stockConc / Math.pow(fold, k),
      totalFold: Math.pow(fold, k),
      transferUl,
      diluentUl: diluent,
      mixedUl: mixed,
      leftUl: left,
      tooSmall: transferUl < minT,
      lowVolume: needed > 0 && left < needed,
    });
  }
  return { steps, totalDiluentUl: diluent * tubes, stockUl: transferUl };
};

/** Fold per step that takes `start` to `end` in `steps` steps. */
export const foldForRange = (start: number, end: number, steps: number): number | null => {
  if (!(start > 0) || !(end > 0) || !(steps >= 1) || end >= start) return null;
  return Math.pow(start / end, 1 / steps);
};

/** Steps needed to go from `start` to at most `end` at a given fold (rounded up). */
export const stepsForRange = (start: number, end: number, fold: number): number | null => {
  if (!(start > 0) || !(end > 0) || !(fold > 1) || end >= start) return null;
  // The tiny tolerance keeps exact powers (1000 → 1 at 10-fold) from rounding up a step.
  return Math.ceil(Math.log(start / end) / Math.log(fold) - 1e-9);
};
