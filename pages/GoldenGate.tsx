import React, { useState } from 'react';
import { Printer, AlertTriangle, Info, Plus, Trash2 } from 'lucide-react';
import { PageHeader, Card, Input, Button } from '../components/UI';
import { safeNum } from '../utils';
import {
  planGoldenGate, DNA_MW_PER_BP, RATIO_OPTIONS,
  PGGASELECT_BP, InsertKind,
} from '../lib/goldengate';

const num = (v: string): number | '' => (v === '' ? '' : parseFloat(v));
const given = (v: number | ''): number => (v === '' ? NaN : safeNum(v));
const fmtUl = (v: number) => `${v.toPrecision(3)} µL`;

interface InsertRow { length: number | ''; conc: number | ''; kind: InsertKind; purified: boolean }

const GoldenGate: React.FC = () => {
  const [vLen, setVLen] = useState<number | ''>(PGGASELECT_BP);
  const [vConc, setVConc] = useState<number | ''>(75);
  const [vAmt, setVAmt] = useState<number | ''>(0.05);
  const [vUnit, setVUnit] = useState<'pmol' | 'ng'>('pmol');
  const [ratioId, setRatioId] = useState<string>(RATIO_OPTIONS[0].id);
  const [inserts, setInserts] = useState<InsertRow[]>([{ length: '', conc: '', kind: 'amplicon', purified: false }]);

  const update = (i: number, patch: Partial<InsertRow>) => setInserts(rows => rows.map((r, k) => (k === i ? { ...r, ...patch } : r)));
  const ratioOpt = RATIO_OPTIONS.find(r => r.id === ratioId) ?? RATIO_OPTIONS[0];

  const plan = planGoldenGate({
    vector: { length: given(vLen), concNgUl: given(vConc), amount: given(vAmt), unit: vUnit },
    inserts: inserts.map(r => ({ length: given(r.length), concNgUl: given(r.conc), kind: r.kind, purified: r.purified })),
    insertRatio: ratioOpt.ratio,
  });
  const ready = plan.fragments.length > 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Golden Gate assembly set-up"
        description="pmol, mass and volumes for a NEBridge Golden Gate Assembly reaction (NEB #E1601/E1602)."
        action={<Button variant="outline" onClick={() => window.print()} icon={<Printer size={16} />}>Print</Button>}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-6">
          <Card title="Destination vector">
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
                    {(['pmol', 'ng'] as const).map(u => (
                      <button key={u} onClick={() => setVUnit(u)}
                        className={`flex-1 py-1.5 text-sm font-bold rounded-lg transition-all ${vUnit === u ? 'bg-white shadow-sm text-violet-600' : 'text-slate-500'}`}>
                        {u}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                NEB uses 0.05 pmol of destination plasmid (pGGAselect, 2,220 bp = 75 ng).
              </p>
            </div>
          </Card>

          <Card title="Insert : vector molar ratio">
            <div className="space-y-3">
              <div className="flex bg-slate-100 p-1 rounded-xl">
                {RATIO_OPTIONS.map(opt => (
                  <button key={opt.id} onClick={() => setRatioId(opt.id)}
                    className={`flex-1 py-1.5 text-sm font-bold rounded-lg transition-all ${ratioId === opt.id ? 'bg-white shadow-sm text-violet-600' : 'text-slate-500'}`}>
                    {opt.label}
                  </button>
                ))}
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">{ratioOpt.source}</p>
            </div>
          </Card>

          <Card title="Inserts" action={
            <Button variant="outline" onClick={() => setInserts(r => (r.length < 12 ? [...r, { length: '', conc: '', kind: 'amplicon', purified: false }] : r))} icon={<Plus size={16} />}>Add</Button>
          }>
            <div className="space-y-5">
              {inserts.map((r, i) => (
                <div key={i} className="space-y-2">
                  <div className="grid grid-cols-2 gap-4">
                    <Input label={`Insert ${i + 1} length`} value={r.length} onChange={e => update(i, { length: num(e.target.value) })} unit="bp" />
                    <Input label="Concentration" value={r.conc} onChange={e => update(i, { conc: num(e.target.value) })} unit="ng/µL" />
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 justify-between">
                    <div className="flex items-center gap-x-4">
                      <label className="flex items-center text-sm text-slate-700">
                        <input type="radio" name={`kind-${i}`} className="mr-1.5" checked={r.kind === 'amplicon'} onChange={() => update(i, { kind: 'amplicon' })} />
                        Amplicon
                      </label>
                      <label className="flex items-center text-sm text-slate-700">
                        <input type="radio" name={`kind-${i}`} className="mr-1.5" checked={r.kind === 'precloned'} onChange={() => update(i, { kind: 'precloned' })} />
                        Precloned
                      </label>
                      {r.kind === 'amplicon' && (
                        <label className="flex items-center text-sm text-slate-700">
                          <input type="checkbox" className="mr-1.5" checked={r.purified} onChange={e => update(i, { purified: e.target.checked })} />
                          Purified
                        </label>
                      )}
                    </div>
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
              {plan.error && !ready && (
                <p className="text-sm text-slate-500">{plan.error}</p>
              )}
              {plan.error && ready && (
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
                          <th className="p-3 text-left font-semibold">Component</th>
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
                          <td className="p-3 text-slate-700">T4 DNA Ligase Buffer (10X)</td>
                          <td /><td /><td />
                          <td className="p-3 text-right font-mono font-bold">{plan.ligaseBufferUl} µL</td>
                        </tr>
                        <tr>
                          <td className="p-3 text-slate-700">NEBridge Golden Gate Enzyme Mix</td>
                          <td /><td /><td />
                          <td className="p-3 text-right font-mono font-bold">{plan.enzymeMixUl} µL</td>
                        </tr>
                        <tr>
                          <td className="p-3 text-slate-700">Nuclease-free water</td>
                          <td /><td /><td />
                          <td className="p-3 text-right font-mono font-bold">{plan.waterUl >= 0 ? fmtUl(plan.waterUl) : '—'}</td>
                        </tr>
                        <tr className="bg-slate-50">
                          <td className="p-3 font-semibold text-slate-700">Total</td>
                          <td /><td className="p-3 text-right font-mono">{plan.totalPmol.toPrecision(3)}</td><td />
                          <td className="p-3 text-right font-mono font-bold">{plan.reactionUl} µL</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  <div className="bg-white p-4 rounded-xl border border-slate-100">
                    <p className="text-xs font-medium text-slate-500 mb-1">Thermocycling ({inserts.length} insert{inserts.length === 1 ? '' : 's'})</p>
                    <p className="text-sm font-mono text-slate-800">{plan.cycling}</p>
                  </div>
                  <p className="text-xs font-mono text-slate-500 bg-white p-4 rounded-xl border border-slate-100 leading-relaxed">
                    pmol = ng × 1,000 / (bp × {DNA_MW_PER_BP} Da)<br />
                    Insert pmol = {ratioOpt.ratio} × vector pmol<br />
                    Volume = ng / concentration
                  </p>
                </>
              )}
              <div className="flex items-start text-xs text-slate-500 leading-relaxed">
                <Info className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0 text-slate-400" />
                <p>
                  NEB's E1601/E1602 protocol uses 0.05 pmol of destination plasmid and 0.05 pmol of each
                  precloned insert (a 1:1 molar ratio for amplicon inserts). Addgene's MoClo guidance starts
                  at 2:1 and raises it to 3:1 for difficult assemblies; both values are offered rather than
                  averaged. Enzyme mix is 1 µL for ≤ 10 inserts, 2 µL above that. Sources: NEB NEBridge Golden
                  Gate Assembly Kit manual (E1601 v2.0); Addgene MoClo protocols.
                </p>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default GoldenGate;
