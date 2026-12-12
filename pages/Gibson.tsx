import React, { useState } from 'react';
import { Printer, AlertTriangle, Info, Plus, Trash2 } from 'lucide-react';
import { PageHeader, Card, Input, Button } from '../components/UI';
import { safeNum } from '../utils';
import { planAssembly, DNA_MW_PER_BP, REACTION_UL, MASTER_MIX_UL } from '../lib/gibson';

const num = (v: string): number | '' => (v === '' ? '' : parseFloat(v));
const given = (v: number | ''): number => (v === '' ? NaN : safeNum(v));
const fmtUl = (v: number) => `${v.toPrecision(3)} µL`;

interface InsertRow { length: number | ''; conc: number | ''; pcr: boolean }

const Gibson: React.FC = () => {
  const [vLen, setVLen] = useState<number | ''>('');
  const [vConc, setVConc] = useState<number | ''>('');
  const [vAmt, setVAmt] = useState<number | ''>('');
  const [vUnit, setVUnit] = useState<'ng' | 'pmol'>('ng');
  const [inserts, setInserts] = useState<InsertRow[]>([{ length: '', conc: '', pcr: false }]);

  const update = (i: number, patch: Partial<InsertRow>) => setInserts(rows => rows.map((r, k) => (k === i ? { ...r, ...patch } : r)));

  const plan = planAssembly({
    vector: { length: given(vLen), concNgUl: given(vConc), amount: given(vAmt), unit: vUnit },
    inserts: inserts.map(r => ({ length: given(r.length), concNgUl: given(r.conc), unpurifiedPcr: r.pcr })),
  });
  const ready = !plan.error || plan.fragments.length > 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="HiFi / Gibson assembly set-up"
        description="Volumes and pmol per fragment for a 20 µL NEBuilder HiFi DNA Assembly reaction."
        action={<Button variant="outline" onClick={() => window.print()} icon={<Printer size={16} />}>Print</Button>}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-6">
          <Card title="Vector">
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <Input label="Length" value={vLen} onChange={e => setVLen(num(e.target.value))} unit="bp" />
                <Input label="Concentration" value={vConc} onChange={e => setVConc(num(e.target.value))} unit="ng/µL" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Input label="Amount to use" value={vAmt} onChange={e => setVAmt(num(e.target.value))} unit={vUnit} />
                <div className="flex flex-col space-y-1.5">
                  <span className="text-sm font-medium text-slate-900">Amount in</span>
                  <div className="flex bg-slate-100 p-1 rounded-xl">
                    {(['ng', 'pmol'] as const).map(u => (
                      <button key={u} onClick={() => setVUnit(u)}
                        className={`flex-1 py-1.5 text-sm font-bold rounded-lg transition-all ${vUnit === u ? 'bg-white shadow-sm text-violet-600' : 'text-slate-500'}`}>
                        {u}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">NEB's optimised cloning uses 50-100 ng of vector.</p>
            </div>
          </Card>

          <Card title="Inserts" action={
            <Button variant="outline" onClick={() => setInserts(r => (r.length < 5 ? [...r, { length: '', conc: '', pcr: false }] : r))} icon={<Plus size={16} />}>Add</Button>
          }>
            <div className="space-y-5">
              {inserts.map((r, i) => (
                <div key={i} className="space-y-2">
                  <div className="grid grid-cols-2 gap-4">
                    <Input label={`Insert ${i + 1} length`} value={r.length} onChange={e => update(i, { length: num(e.target.value) })} unit="bp" />
                    <Input label="Concentration" value={r.conc} onChange={e => update(i, { conc: num(e.target.value) })} unit="ng/µL" />
                  </div>
                  <div className="flex items-center justify-between">
                    <label className="flex items-center text-sm text-slate-700">
                      <input type="checkbox" className="mr-2" checked={r.pcr} onChange={e => update(i, { pcr: e.target.checked })} />
                      Unpurified PCR product
                    </label>
                    {inserts.length > 1 && (
                      <button onClick={() => setInserts(rows => rows.filter((_, k) => k !== i))} className="text-slate-400 hover:text-red-600" aria-label={`Remove insert ${i + 1}`}>
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <div className="lg:col-span-7">
          <Card title="Reaction" className="bg-slate-50 h-full">
            <div className="space-y-5">
              {plan.error && plan.fragments.length === 0 && (
                <p className="text-sm text-slate-500">{plan.error}</p>
              )}
              {plan.error && plan.fragments.length > 0 && (
                <div className="flex items-start p-4 rounded-xl bg-red-50 text-red-800 text-sm border border-red-100">
                  <AlertTriangle className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0" /> {plan.error}
                </div>
              )}
              {plan.warnings.map((w, i) => (
                <div key={i} className="flex items-start p-4 rounded-xl bg-amber-50 text-amber-800 text-sm border border-amber-100">
                  <AlertTriangle className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0" /> {w}
                </div>
              ))}
              {ready && (
                <>
                  <div className="overflow-x-auto bg-white rounded-2xl border border-slate-100 shadow-sm">
                    <table className="w-full text-sm">
                      <thead className="text-slate-500 text-xs">
                        <tr>
                          <th className="p-3 text-left font-semibold">Fragment</th>
                          <th className="p-3 text-right font-semibold">Molar ratio</th>
                          <th className="p-3 text-right font-semibold">pmol</th>
                          <th className="p-3 text-right font-semibold">ng</th>
                          <th className="p-3 text-right font-semibold">Volume</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {plan.fragments.map(f => (
                          <tr key={f.name}>
                            <td className="p-3 font-bold text-slate-700">{f.name} <span className="font-normal text-slate-500">{f.length} bp</span></td>
                            <td className="p-3 text-right font-mono">{f.ratio === 1 ? '1' : `${f.ratio}`}</td>
                            <td className="p-3 text-right font-mono">{f.pmol.toPrecision(3)}</td>
                            <td className="p-3 text-right font-mono">{f.ng.toPrecision(3)}</td>
                            <td className="p-3 text-right font-mono font-bold text-violet-600">{fmtUl(f.volumeUl)}</td>
                          </tr>
                        ))}
                        <tr>
                          <td className="p-3 text-slate-700">NEBuilder HiFi master mix (2X)</td>
                          <td /><td /><td />
                          <td className="p-3 text-right font-mono font-bold">{MASTER_MIX_UL} µL</td>
                        </tr>
                        <tr>
                          <td className="p-3 text-slate-700">Nuclease-free water</td>
                          <td /><td /><td />
                          <td className="p-3 text-right font-mono font-bold">{plan.waterUl >= 0 ? fmtUl(plan.waterUl) : '—'}</td>
                        </tr>
                        <tr className="bg-slate-50">
                          <td className="p-3 font-semibold text-slate-700">Total</td>
                          <td /><td className="p-3 text-right font-mono">{plan.totalPmol.toPrecision(3)}</td><td />
                          <td className="p-3 text-right font-mono font-bold">{REACTION_UL} µL</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  <p className="text-sm text-slate-700">
                    {plan.mode.pieces} fragments: incubate at 50°C for {plan.mode.minutes} minutes. NEB recommends {plan.mode.totalPmolMin}-{plan.mode.totalPmolMax} pmol in total and {plan.mode.overlapBp} bp overlaps.
                  </p>
                  <p className="text-xs font-mono text-slate-500 bg-white p-4 rounded-xl border border-slate-100 leading-relaxed">
                    pmol = ng × 1,000 / (bp × {DNA_MW_PER_BP} Da)<br />
                    {plan.mode.insertRatio === null
                      ? 'Insert pmol = vector pmol (equimolar)'
                      : 'Insert pmol = 2 × vector pmol; 5 × for an insert under 200 bp'}<br />
                    Volume = ng / concentration
                  </p>
                </>
              )}
              <div className="flex items-start text-xs text-slate-500 leading-relaxed">
                <Info className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0 text-slate-400" />
                <p>
                  Fragments counts every piece including the vector: a vector with one or two inserts is 2-3 fragments
                  (1:2 vector to insert), a vector with three to five inserts is 4-6 fragments (equimolar, NEB suggests 0.05 pmol each).
                  NEB's formula uses 650 Da per bp. Source: NEB NEBuilder HiFi DNA Assembly Cloning Kit manual (E5520).
                </p>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Gibson;
