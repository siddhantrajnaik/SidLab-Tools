import React, { useState } from 'react';
import { Printer, AlertTriangle, Info, Plus, Trash2 } from 'lucide-react';
import { PageHeader, Card, Input, Select, Button } from '../components/UI';
import { safeNum } from '../utils';
import { lanePlan } from '../lib/gelload';

const num = (v: string): number | '' => (v === '' ? '' : parseFloat(v));
const ul = (v: number) => `${v.toPrecision(3)} µL`;

interface Sample { name: string; conc: number | '' }

const GelLoading: React.FC = () => {
  const [target, setTarget] = useState<number | ''>(20);
  const [laneVol, setLaneVol] = useState<number | ''>(20);
  const [bufferX, setBufferX] = useState('4');
  const [samples, setSamples] = useState<Sample[]>([
    { name: 'Sample 1', conc: 2.4 },
    { name: 'Sample 2', conc: 1.1 },
    { name: 'Sample 3', conc: 3.8 },
  ]);

  const update = (i: number, patch: Partial<Sample>) => setSamples(s => s.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const inputsMissing = target === '' || laneVol === '';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Gel loading"
        description="Sample, sample buffer and diluent volumes for equal protein in every lane."
        action={<Button variant="outline" onClick={() => window.print()} icon={<Printer size={16} />}>Print</Button>}
      />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-4">
          <Card title="Lane">
            <div className="space-y-4">
              <Input label="Protein per lane" value={target} onChange={e => setTarget(num(e.target.value))} unit="µg" />
              <Input label="Final volume per lane" value={laneVol} onChange={e => setLaneVol(num(e.target.value))} unit="µL" />
              <Select label="Sample buffer stock" value={bufferX} onChange={e => setBufferX(e.target.value)}>
                <option value="2">2x</option>
                <option value="4">4x</option>
                <option value="5">5x</option>
                <option value="6">6x</option>
              </Select>
              <div className="flex items-start text-xs text-slate-500 leading-relaxed">
                <Info className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0 text-slate-400" />
                <p>
                  An Nx buffer is one Nth of the final volume. Bio-Rad's instructions agree: 1 part sample to
                  1 part 2x buffer, or 3 parts sample to 1 part 4x buffer. Add reducing agent to the buffer as
                  its maker directs; this tool does not change the volumes for it.
                </p>
              </div>
            </div>
          </Card>
        </div>
        <div className="lg:col-span-8">
          <Card
            title="Samples"
            action={<Button variant="outline" size="sm" onClick={() => setSamples(s => [...s, { name: `Sample ${s.length + 1}`, conc: '' }])} icon={<Plus size={14} />}>Add</Button>}
          >
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-slate-500 text-xs">
                  <tr>
                    <th className="py-2 text-left font-semibold">Name</th>
                    <th className="py-2 text-left font-semibold pl-2">mg/mL</th>
                    <th className="py-2 text-right font-semibold">Sample</th>
                    <th className="py-2 text-right font-semibold">Buffer</th>
                    <th className="py-2 text-right font-semibold">Water</th>
                    <th className="w-8" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {samples.map((s, i) => {
                    const p = lanePlan({ concMgPerMl: safeNum(s.conc), targetUg: safeNum(target), laneVolumeUl: safeNum(laneVol), bufferX: parseFloat(bufferX) });
                    const blank = s.conc === '' || inputsMissing;
                    return (
                      <React.Fragment key={i}>
                        <tr className={p.smallPipette && !blank ? 'bg-amber-50' : ''}>
                          <td className="py-2 pr-2"><input aria-label="Sample name" className="w-full rounded-lg border border-slate-300 py-1.5 px-2 text-sm" value={s.name} onChange={e => update(i, { name: e.target.value })} /></td>
                          <td className="py-2 pl-2"><input aria-label="Concentration in mg/mL" type="number" step="any" className="w-24 rounded-lg border border-slate-300 py-1.5 px-2 text-sm" value={s.conc} onChange={e => update(i, { conc: num(e.target.value) })} /></td>
                          {blank ? (
                            <td colSpan={3} className="py-2 text-right text-slate-400 text-xs">enter a value</td>
                          ) : p.error ? (
                            <td colSpan={3} className="py-2 text-right text-amber-700 text-xs">{p.maxUg !== undefined ? 'too dilute' : p.error}</td>
                          ) : (
                            <>
                              <td className="py-2 text-right font-mono font-bold text-violet-600">{ul(p.sampleUl!)}</td>
                              <td className="py-2 text-right font-mono">{ul(p.bufferUl!)}</td>
                              <td className="py-2 text-right font-mono">{ul(p.diluentUl!)}</td>
                            </>
                          )}
                          <td className="py-2 text-right">
                            <button aria-label="Remove sample" onClick={() => setSamples(x => x.filter((_, k) => k !== i))} className="text-slate-400 hover:text-red-500"><Trash2 size={14} /></button>
                          </td>
                        </tr>
                        {!blank && p.error && (
                          <tr><td colSpan={6} className="pb-2 text-xs text-amber-700"><AlertTriangle className="inline h-3 w-3 mr-1" />{p.error}</td></tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
              {inputsMissing && <p className="text-xs text-slate-500 mt-3">Enter the protein per lane and the final volume.</p>}
              {samples.some(s => s.conc !== '' && !inputsMissing && lanePlan({ concMgPerMl: safeNum(s.conc), targetUg: safeNum(target), laneVolumeUl: safeNum(laneVol), bufferX: parseFloat(bufferX) }).smallPipette) && (
                <p className="text-xs text-amber-700 mt-3">Highlighted rows take under 1 µL of sample, where pipetting error dominates; dilute the sample first.</p>
              )}
            </div>
            <p className="text-xs font-mono text-slate-500 bg-slate-50 p-4 rounded-xl border border-slate-100 mt-4">
              sample = µg ÷ (mg/mL) &nbsp;|&nbsp; buffer = {safeNum(laneVol) || '…'} µL ÷ {bufferX} &nbsp;|&nbsp; water = final volume − sample − buffer
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default GelLoading;
