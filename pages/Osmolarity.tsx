import React, { useState } from 'react';
import { Printer, AlertTriangle, Info, Plus, Trash2 } from 'lucide-react';
import { PageHeader, Card, Input, Button, Select } from '../components/UI';
import { safeNum, formatScientific } from '../utils';
import { osmolarity, SOLUTES, soluteById } from '../lib/osmolarity';

const num = (v: string): number | '' => (v === '' ? '' : parseFloat(v));

interface Row { soluteId: string; conc: number | ''; unit: 'mM' | 'M' }

const toM = (conc: number, unit: 'mM' | 'M') => (unit === 'mM' ? conc / 1000 : conc);

const Osmolarity: React.FC = () => {
  const [rows, setRows] = useState<Row[]>([{ soluteId: 'nacl', conc: 154, unit: 'mM' }]);

  const update = (i: number, patch: Partial<Row>) => setRows(rs => rs.map((r, k) => (k === i ? { ...r, ...patch } : r)));

  const components = rows.map(r => {
    const s = soluteById(r.soluteId);
    const concM = r.conc === '' ? NaN : toM(safeNum(r.conc), r.unit);
    return { name: s ? s.formula : r.soluteId, concM, i: s ? s.i : NaN, phi: s?.phi };
  });
  const result = osmolarity(components);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Osmolarity"
        description="Ideal osmolarity from a solution's solutes, and how far an osmometer reading sits below it."
        action={<Button variant="outline" onClick={() => window.print()} icon={<Printer size={16} />}>Print</Button>}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5">
          <Card title="Solutes" action={
            <Button variant="outline" onClick={() => setRows(r => (r.length < 10 ? [...r, { soluteId: 'kcl', conc: '', unit: 'mM' }] : r))} icon={<Plus size={16} />}>Add</Button>
          }>
            <div className="space-y-5">
              {rows.map((r, i) => {
                const s = soluteById(r.soluteId);
                return (
                  <div key={i} className="space-y-2">
                    <Select label={`Solute ${i + 1}`} value={r.soluteId} onChange={e => update(i, { soluteId: e.target.value })}>
                      {SOLUTES.map(so => (
                        <option key={so.id} value={so.id}>{so.name} ({so.formula})</option>
                      ))}
                    </Select>
                    <div className="grid grid-cols-2 gap-4">
                      <Input label="Concentration" value={r.conc} onChange={e => update(i, { conc: num(e.target.value) })} unit={r.unit} />
                      <div className="flex flex-col space-y-1.5">
                        <span className="text-sm font-medium text-slate-900">Unit</span>
                        <div className="flex bg-slate-100 p-1 rounded-xl">
                          {(['mM', 'M'] as const).map(u => (
                            <button key={u} onClick={() => update(i, { unit: u })}
                              className={`flex-1 py-1.5 text-sm font-bold rounded-lg transition-all ${r.unit === u ? 'bg-white shadow-sm text-violet-600' : 'text-slate-500'}`}>
                              {u}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>
                        i = {s?.i} particle{s?.i === 1 ? '' : 's'}
                        {s?.phi !== undefined ? ` · φ ${s.phi}` : ' · no cited φ'}
                      </span>
                      {rows.length > 1 && (
                        <button onClick={() => setRows(rs => rs.filter((_, k) => k !== i))} className="text-slate-400 hover:text-red-600" aria-label={`Remove solute ${i + 1}`}>
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>

        <div className="lg:col-span-7">
          <Card title="Osmolarity" className="bg-slate-50 h-full">
            {result.error ? (
              <p className="text-sm text-slate-500">{result.error}</p>
            ) : (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
                    <p className="text-xs font-medium text-slate-500 mb-1">Ideal osmolarity</p>
                    <p className="text-3xl font-bold text-violet-600">{formatScientific(result.idealMosmol, 1)}</p>
                    <p className="text-xs text-slate-500 mt-1"><span className="normal-case">mOsm/L</span></p>
                  </div>
                  <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
                    <p className="text-xs font-medium text-slate-500 mb-1">Estimated osmolality (osmometer)</p>
                    {result.estimatedMosmolality !== null ? (
                      <>
                        <p className="text-3xl font-bold text-slate-800">{formatScientific(result.estimatedMosmolality, 1)}</p>
                        <p className="text-xs text-slate-500 mt-1"><span className="normal-case">mOsm/kg</span>, approximate (molar ≈ molal in dilute solution)</p>
                      </>
                    ) : (
                      <>
                        <p className="text-xl font-bold text-slate-400">not given</p>
                        <p className="text-xs text-slate-500 mt-1">no cited coefficient for every solute</p>
                      </>
                    )}
                  </div>
                </div>

                <div className="overflow-x-auto bg-white rounded-2xl border border-slate-100 shadow-sm">
                  <table className="w-full text-sm">
                    <thead className="text-slate-500 text-xs">
                      <tr>
                        <th className="p-3 text-left font-semibold">Solute</th>
                        <th className="p-3 text-right font-semibold">mol/L</th>
                        <th className="p-3 text-right font-semibold">i</th>
                        <th className="p-3 text-right font-semibold"><span className="normal-case">mOsm/L</span></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {result.components.map((c, i) => (
                        <tr key={i}>
                          <td className="p-3 font-bold text-slate-700">{c.name}</td>
                          <td className="p-3 text-right font-mono">{formatScientific(c.concM, 3)}</td>
                          <td className="p-3 text-right font-mono">{c.i}</td>
                          <td className="p-3 text-right font-mono font-bold text-violet-600">{formatScientific(c.idealOsmol * 1000, 1)}</td>
                        </tr>
                      ))}
                      <tr className="bg-slate-50">
                        <td className="p-3 font-semibold text-slate-700" colSpan={3}>Total ideal</td>
                        <td className="p-3 text-right font-mono font-bold">{formatScientific(result.idealMosmol, 1)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <p className="text-xs font-mono text-slate-500 bg-white p-4 rounded-xl border border-slate-100 leading-relaxed">
                  osmolarity = Σ (concentration × i)<br />
                  i = osmotically active particles per formula unit (van ’t Hoff factor)
                </p>

                <div className="flex items-start p-4 rounded-xl bg-amber-50 text-amber-800 text-sm border border-amber-100">
                  <AlertTriangle className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0" />
                  <p>
                    An osmometer measures <strong>osmolality</strong> (osmoles per kg of water), not this ideal
                    osmolarity. The real reading is a few percent lower, because interionic attraction makes the
                    ions less than fully independent — the osmotic coefficient <span className="normal-case">φ</span> is
                    below 1 for salts and approaches 1 only as the solution gets very dilute. For 0.9% saline
                    (0.154 M NaCl) the ideal value is 308 <span className="normal-case">mOsm/L</span> but a measured
                    osmolality is about 286 <span className="normal-case">mOsm/kg</span>.
                  </p>
                </div>

                {result.estimatedMosmolality !== null ? (
                  <div className="flex items-start text-xs text-slate-500 leading-relaxed">
                    <Info className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0 text-slate-400" />
                    <p>
                      The osmolality estimate applies a published osmotic coefficient
                      <span className="normal-case"> φ</span> (NaCl 0.932, KCl 0.927 at 0.1 mol/kg, 25 °C, Robinson &amp;
                      Stokes; <span className="normal-case">φ</span> ≈ 1 for nonelectrolytes). <span className="normal-case">φ</span> depends
                      on concentration, so this is approximate away from ~0.1 mol/L.
                    </p>
                  </div>
                ) : (
                  <div className="flex items-start text-xs text-slate-500 leading-relaxed">
                    <Info className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0 text-slate-400" />
                    <p>
                      No osmolality estimate is shown because a cited osmotic coefficient is not available for
                      every solute ({result.uncitedSolutes.join(', ')}). Only the ideal osmolarity is given rather
                      than mixing cited and assumed coefficients.
                    </p>
                  </div>
                )}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Osmolarity;
