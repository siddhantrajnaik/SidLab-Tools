import { describe, it, expect } from 'vitest';
import { lanePlan } from './gelload';

// Hand computation: sample = ug / (ug/uL); buffer = lane volume / N; water = remainder.
describe('lane plan', () => {
  it('20 ug at 2 mg/mL, 20 uL lane, 4x buffer: 10 uL sample, 5 uL buffer, 5 uL water', () => {
    const r = lanePlan({ concMgPerMl: 2, targetUg: 20, laneVolumeUl: 20, bufferX: 4 });
    expect(r.sampleUl).toBeCloseTo(10, 10);
    expect(r.bufferUl).toBeCloseTo(5, 10);
    expect(r.diluentUl).toBeCloseTo(5, 10);
  });
  it('2x buffer is half the lane (Bio-Rad 1:1)', () => {
    const r = lanePlan({ concMgPerMl: 4, targetUg: 20, laneVolumeUl: 20, bufferX: 2 });
    expect(r.bufferUl).toBeCloseTo(10, 10);
    expect(r.sampleUl).toBeCloseTo(5, 10);
    expect(r.diluentUl).toBeCloseTo(5, 10);
  });
  it('4x buffer with undiluted sample is 3 parts sample to 1 part buffer (Bio-Rad)', () => {
    const r = lanePlan({ concMgPerMl: 3, targetUg: 45, laneVolumeUl: 20, bufferX: 4 });
    expect(r.sampleUl).toBeCloseTo(15, 10);
    expect(r.bufferUl).toBeCloseTo(5, 10);
    expect(r.diluentUl).toBeCloseTo(0, 10);
  });
  it('5x buffer in a 15 uL lane is 3 uL; 0.7 mg/mL for 10 ug is 14.29 uL, which does not fit', () => {
    const r = lanePlan({ concMgPerMl: 0.7, targetUg: 10, laneVolumeUl: 15, bufferX: 5 });
    expect(r.error).toBeDefined();
    expect(r.maxUg).toBeCloseTo(8.4, 10);
    expect(r.bufferUl).toBeCloseTo(3, 10);
  });
  it('flags a sample volume under 1 uL', () => {
    expect(lanePlan({ concMgPerMl: 10, targetUg: 5, laneVolumeUl: 20, bufferX: 4 }).smallPipette).toBe(true);
    expect(lanePlan({ concMgPerMl: 2, targetUg: 20, laneVolumeUl: 20, bufferX: 4 }).smallPipette).toBe(false);
  });
  it('an exact fit has no diluent and no error', () => {
    const r = lanePlan({ concMgPerMl: 1, targetUg: 15, laneVolumeUl: 20, bufferX: 4 });
    expect(r.error).toBeUndefined();
    expect(r.diluentUl).toBe(0);
  });
  it('rejects empty, zero and sub-1x input', () => {
    expect(lanePlan({ concMgPerMl: NaN, targetUg: 20, laneVolumeUl: 20, bufferX: 4 }).error).toBeDefined();
    expect(lanePlan({ concMgPerMl: 0, targetUg: 20, laneVolumeUl: 20, bufferX: 4 }).error).toBeDefined();
    expect(lanePlan({ concMgPerMl: 1, targetUg: 20, laneVolumeUl: 20, bufferX: 0.5 }).error).toBeDefined();
  });
});
