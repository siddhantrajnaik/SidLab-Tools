import { describe, it, expect } from 'vitest';
import { osmolarity, SOLUTES, soluteById } from './osmolarity';

// Reference values:
//  - Teaching worked example (UBC / Silverthorn): a mix of 0.3 M glucose, 0.2 M NaCl and
//    0.1 M CaCl2 has osmolarity (0.3x1) + (0.2x2) + (0.1x3) = 1.0 Osm/L.
//  - Normal saline (0.9% NaCl = 0.154 M, i = 2): ideal 308 mOsm/L. Deranged Physiology quotes
//    calculated ~300 mOsm and measured ~286 mOsm for 0.15 M NaCl; with phi = 0.932, 0.154 M
//    NaCl gives 0.154 * 2 * 0.932 = 0.287 Osm/kg = 287 mOsm/kg, matching the ~286 measured.

describe('ideal osmolarity = sum of concentration x dissociation number', () => {
  it('teaching mix sums to exactly 1.0 Osm/L', () => {
    const r = osmolarity([
      { name: 'Glucose', concM: 0.3, i: 1 },
      { name: 'NaCl', concM: 0.2, i: 2 },
      { name: 'CaCl2', concM: 0.1, i: 3 },
    ]);
    expect(r.idealOsmol).toBeCloseTo(1.0, 10);
    expect(r.idealMosmol).toBeCloseTo(1000, 7);
  });

  it('0.154 M NaCl is 308 mOsm/L ideal', () => {
    const r = osmolarity([{ name: 'NaCl', concM: 0.154, i: 2 }]);
    expect(r.idealMosmol).toBeCloseTo(308, 6);
  });

  it('per-solute particle contributions are concM x i', () => {
    const r = osmolarity([
      { name: 'Glucose', concM: 0.3, i: 1 },
      { name: 'NaCl', concM: 0.2, i: 2 },
    ]);
    expect(r.components[0].idealOsmol).toBeCloseTo(0.3, 10);
    expect(r.components[1].idealOsmol).toBeCloseTo(0.4, 10);
  });
});

describe('estimated osmolality (osmotic coefficient applied only when citable)', () => {
  it('0.154 M NaCl with phi 0.932 gives ~287 mOsm/kg, below the 308 ideal', () => {
    const nacl = soluteById('nacl')!;
    const r = osmolarity([{ name: 'NaCl', concM: 0.154, i: nacl.i, phi: nacl.phi }]);
    expect(r.estimatedMosmolality).not.toBeNull();
    expect(r.estimatedMosmolality!).toBeCloseTo(287, 0);
    expect(r.estimatedMosmolality!).toBeLessThan(r.idealMosmol);
    expect(r.uncitedSolutes).toEqual([]);
  });

  it('withholds an osmolality estimate when a solute has no citable phi', () => {
    const cacl2 = soluteById('cacl2')!;
    expect(cacl2.phi).toBeUndefined();
    const r = osmolarity([
      { name: 'NaCl', concM: 0.1, i: 2, phi: 0.932 },
      { name: 'CaCl2', concM: 0.05, i: cacl2.i, phi: cacl2.phi },
    ]);
    expect(r.estimatedOsmolality).toBeNull();
    expect(r.estimatedMosmolality).toBeNull();
    expect(r.uncitedSolutes).toContain('CaCl2');
    // Ideal is still reported.
    expect(r.idealMosmol).toBeCloseTo((0.1 * 2 + 0.05 * 3) * 1000, 6);
  });

  it('a nonelectrolyte (phi ~ 1) barely changes the estimate', () => {
    const glu = soluteById('glucose')!;
    const r = osmolarity([{ name: 'Glucose', concM: 0.28, i: glu.i, phi: glu.phi }]);
    expect(r.estimatedMosmolality!).toBeCloseTo(280, 6);
  });
});

describe('solute table', () => {
  it('has the standard dissociation numbers', () => {
    const get = (id: string) => soluteById(id)!.i;
    expect(get('nacl')).toBe(2);
    expect(get('kcl')).toBe(2);
    expect(get('cacl2')).toBe(3);
    expect(get('mgcl2')).toBe(3);
    expect(get('na2hpo4')).toBe(3);
    expect(get('mgso4')).toBe(2);
    expect(get('glucose')).toBe(1);
    expect(get('sucrose')).toBe(1);
  });
  it('cites phi only for NaCl, KCl and nonelectrolytes, not for divalent salts', () => {
    expect(soluteById('nacl')!.phi).toBe(0.932);
    expect(soluteById('kcl')!.phi).toBe(0.927);
    expect(soluteById('cacl2')!.phi).toBeUndefined();
    expect(soluteById('mgcl2')!.phi).toBeUndefined();
    expect(soluteById('na2hpo4')!.phi).toBeUndefined();
    expect(SOLUTES.every(s => s.i >= 1)).toBe(true);
  });
});

describe('empty / invalid input', () => {
  it('reports an error when nothing is entered', () => {
    const r = osmolarity([]);
    expect(r.error).toBeTruthy();
    expect(r.components).toEqual([]);
  });
  it('ignores zero and non-finite concentrations', () => {
    const r = osmolarity([
      { name: 'NaCl', concM: 0.1, i: 2, phi: 0.932 },
      { name: 'KCl', concM: 0, i: 2, phi: 0.927 },
      { name: 'Bad', concM: NaN, i: 2 },
    ]);
    expect(r.components).toHaveLength(1);
    expect(r.idealMosmol).toBeCloseTo(200, 6);
  });
});
