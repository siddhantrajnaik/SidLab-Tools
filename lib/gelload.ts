// Gel loading: volume of each sample, sample buffer and diluent so every lane has the same
// mass of protein in the same final volume and 1x sample buffer.
//
// A Nx sample buffer must make up 1/N of the final volume to be diluted to 1x. Bio-Rad's
// instructions agree: 2x Laemmli buffer, 1 part sample to 1 part buffer (cat. 1610737); 4x,
// 3 parts sample to 1 part buffer (cat. 1610747)
// (https://www.bio-rad.com/en-us/sku/1610747-4x-laemmli-sample-buffer?ID=1610747).
// Concentration in mg/mL is numerically the same as ug/uL.

export interface LaneInput { concMgPerMl: number; targetUg: number; laneVolumeUl: number; bufferX: number }
export interface LanePlan {
  error?: string;
  sampleUl?: number;
  bufferUl?: number;
  diluentUl?: number;
  maxUg?: number;          // the most protein this concentration can put in the lane
  smallPipette?: boolean;  // sample volume under 1 uL
}

export function lanePlan(i: LaneInput): LanePlan {
  if (![i.concMgPerMl, i.targetUg, i.laneVolumeUl, i.bufferX].every(Number.isFinite)) return { error: 'Enter a number in every field.' };
  if (!(i.concMgPerMl > 0)) return { error: 'Enter a concentration above zero.' };
  if (!(i.targetUg > 0)) return { error: 'Enter a protein mass above zero.' };
  if (!(i.laneVolumeUl > 0)) return { error: 'Enter a lane volume above zero.' };
  if (!(i.bufferX >= 1)) return { error: 'The sample buffer stock must be 1x or more concentrated.' };
  const bufferUl = i.laneVolumeUl / i.bufferX;
  const sampleUl = i.targetUg / i.concMgPerMl;
  const room = i.laneVolumeUl - bufferUl;
  const maxUg = room * i.concMgPerMl;
  if (sampleUl > room + 1e-9) {
    return { error: `Too dilute: ${sampleUl.toPrecision(3)} µL of sample does not fit in ${room.toPrecision(3)} µL beside the buffer. At most ${maxUg.toPrecision(3)} µg fits; raise the lane volume, use a more concentrated sample buffer, or concentrate the sample.`, maxUg, bufferUl, sampleUl };
  }
  return { sampleUl, bufferUl, diluentUl: Math.max(0, room - sampleUl), maxUg, smallPipette: sampleUl < 1 };
}
