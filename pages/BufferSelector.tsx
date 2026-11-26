import React, { useMemo, useState } from 'react';
import { RefreshCw, Printer, Thermometer, AlertTriangle } from 'lucide-react';
import { PageHeader, Card, Input, Button } from '../components/UI';
import { safeNum } from '../utils';
import {
  BUFFERS, bufferById, pKaAt, dpKadT, bufferRecipe, phAfterTempChange, suggestBuffers, baseFraction,
} from '../lib/buffers';

const BufferSelector: React.FC = () => {
  const [targetPh, setTargetPh] = useState<number | ''>(7.4);
  const [workingC, setWorkingC] = useState<number | ''>(25);
  const [molarity, setMolarity] = useState<number | ''>(50);
  const [volume, setVolume] = useState<number | ''>(500);
  const [selectedId, setSelectedId] = useState('hepes');
  const [useC, setUseC] = useState<number | ''>(4);

  const num = (v: string): number | '' => (v === '' ? '' : parseFloat(v));

  const pH = safeNum(targetPh);
  const tempC = safeNum(workingC);
  // An empty pH or temperature field would otherwise read as 0 and show a recipe for pH 0 at 0 °C.
  const ready = targetPh !== '' && workingC !== '' && Number.isFinite(pH) && Number.isFinite(tempC);

  const suggestions = useMemo(() => suggestBuffers(pH, tempC), [pH, tempC]);
  const selected = bufferById(selectedId) ?? BUFFERS[0];

  // Molarity is entered in mM and volume in mL.
  const recipe = bufferRecipe(selected, pH, tempC, safeNum(molarity) / 1000, safeNum(volume) / 1000);
  const shifted = phAfterTempChange(selected, pH, tempC, safeNum(useC));
  const drift = shifted - pH;

  const reset = () => {
    setTargetPh(7.4); setWorkingC(25); setMolarity(50); setVolume(500);
    setSelectedId('hepes'); setUseC(4);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Buffer selector"
        description="Buffers for a target pH, the recipe, and the pH shift with temperature."
        action={<Button variant="outline" onClick={() => window.print()} icon={<Printer size={16} />}>Print</Button>}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-6">
          <Card title="Target" action={
            <Button variant="ghost" size="sm" onClick={reset} className="text-slate-500">
              <RefreshCw size={16} className="mr-2" /> Reset
            </Button>
          }>
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <Input label="Target pH" value={targetPh} onChange={e => setTargetPh(num(e.target.value))} />
                <Input label="Titrate at" value={workingC} onChange={e => setWorkingC(num(e.target.value))} unit="°C" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Input label="Concentration" value={molarity} onChange={e => setMolarity(num(e.target.value))} unit="mM" />
                <Input label="Volume" value={volume} onChange={e => setVolume(num(e.target.value))} unit="mL" />
              </div>

              <div>
                {ready && (
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                    Buffers covering pH {pH.toFixed(2)} at {tempC}°C
                  </p>
                )}
                {!ready ? (
                  <p className="p-4 rounded-xl bg-slate-50 text-slate-500 text-sm border border-slate-200">
                    Enter a target pH and temperature.
                  </p>
                ) : suggestions.length === 0 ? (
                  <div className="flex items-start p-4 rounded-xl bg-amber-50 text-amber-800 text-sm border border-amber-100">
                    <AlertTriangle className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0" />
                    No buffer in this table has a pKa within one unit of pH {pH.toFixed(2)}. The set
                    spans roughly pH 2 to 11.5.
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {suggestions.map(b => {
                      const pKa = pKaAt(b, tempC);
                      const active = b.id === selectedId;
                      return (
                        <button
                          key={b.id}
                          onClick={() => setSelectedId(b.id)}
                          className={`w-full flex items-center justify-between px-4 py-2.5 rounded-xl border text-left transition-all ${
                            active
                              ? 'bg-teal-500 text-white border-teal-500'
                              : 'bg-white border-slate-200 hover:border-teal-300'}`}
                        >
                          <span className="font-bold text-sm">{b.name}</span>
                          <span className={`font-mono text-xs ${active ? 'text-teal-50' : 'text-slate-500'}`}>
                            pKa {pKa.toFixed(2)} · {dpKadT(b, tempC) >= 0 ? '+' : ''}{dpKadT(b, tempC).toFixed(3)}/°C
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
                <p className="text-xs text-slate-500 mt-3 leading-relaxed">
                  Closest pKa first. A buffer works within about one pH unit of its pKa.
                </p>
              </div>
            </div>
          </Card>

          <Card title="All buffers">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-slate-500 text-xs uppercase tracking-wider">
                  <tr>
                    <th className="py-2 text-left font-semibold">Buffer</th>
                    <th className="py-2 text-right font-semibold">pKa 25°C</th>
                    <th className="py-2 text-right font-semibold">pKa {tempC}°C</th>
                    <th className="py-2 text-right font-semibold">ΔpKa/°C</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {BUFFERS.map(b => (
                    <tr
                      key={b.id}
                      onClick={() => setSelectedId(b.id)}
                      className={`cursor-pointer ${b.id === selectedId ? 'bg-teal-50' : 'hover:bg-slate-50'}`}
                    >
                      <td className="py-1.5 font-medium text-slate-700">{b.name}</td>
                      <td className="py-1.5 text-right font-mono text-slate-500">{b.pKa25.toFixed(2)}</td>
                      <td className="py-1.5 text-right font-mono text-slate-900 font-bold">{pKaAt(b, tempC).toFixed(2)}</td>
                      <td className="py-1.5 text-right font-mono text-slate-500">{dpKadT(b, tempC).toFixed(3)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        <div className="lg:col-span-7 space-y-6">
          <Card title={`${selected.name} recipe`}>
            {!ready ? (
              <p className="text-sm text-slate-500">Enter a target pH and temperature to see the recipe.</p>
            ) : (
            <div className="space-y-6">
              {!recipe.inRange && (
                <div className="flex items-start p-4 rounded-xl bg-amber-50 text-amber-800 text-sm border border-amber-100">
                  <AlertTriangle className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0" />
                  pH {pH.toFixed(2)} is more than a unit from {selected.name}'s pKa of{' '}
                  {recipe.pKa.toFixed(2)} at {tempC}°C. It will barely buffer here.
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200">
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Acidic form</p>
                  <p className="text-2xl font-bold text-slate-900">{(recipe.acidMol * 1000).toFixed(2)} <span className="text-sm font-medium text-slate-500">mmol</span></p>
                  <p className="text-xs text-slate-500 mt-1">{((1 - baseFraction(pH, recipe.pKa)) * 100).toFixed(1)}% of the buffer</p>
                </div>
                <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200">
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Basic form</p>
                  <p className="text-2xl font-bold text-teal-600">{(recipe.baseMol * 1000).toFixed(2)} <span className="text-sm font-medium text-slate-500">mmol</span></p>
                  <p className="text-xs text-slate-500 mt-1">base : acid = {recipe.ratio.toFixed(2)} : 1</p>
                </div>
              </div>

              <div className="p-5 rounded-2xl border border-slate-200">
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">Working</p>
                <p className="font-mono text-sm text-slate-700">
                  pH = pKa + log₁₀([base]/[acid]) = {recipe.pKa.toFixed(3)} + log₁₀({recipe.ratio.toFixed(3)}) = {pH.toFixed(2)}
                </p>
                <p className="text-xs text-slate-500 mt-3">
                  Buffer capacity β = {recipe.capacity.toFixed(4)} mol·L⁻¹ per pH unit — the most a{' '}
                  {safeNum(molarity)} mM buffer can give is {(Math.LN10 * safeNum(molarity) / 1000 / 4).toFixed(4)}, at its pKa.
                </p>
                <p className="text-xs text-slate-500 mt-2">
                  Dissolve {(((recipe.acidMol + recipe.baseMol) * 1000)).toFixed(2)} mmol of either form in
                  a little under {safeNum(volume)} mL, titrate to pH {pH.toFixed(2)} at {tempC}°C, make up to volume.
                </p>
                <p className="text-xs text-slate-500 mt-2">
                  This is a Henderson–Hasselbalch estimate that ignores ionic strength, so treat the
                  ratio as a starting point and titrate with a pH meter. For multiply-charged buffers
                  such as phosphate and citrate the real pH can be off by several tenths.
                </p>
              </div>

              <div className="p-5 rounded-2xl border border-slate-200">
                <div className="flex items-center mb-3">
                  <Thermometer size={16} className="text-slate-400 mr-2" />
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Temperature shift</p>
                </div>
                <div className="flex items-end gap-4">
                  <div className="w-28">
                    <Input label="Used at" value={useC} onChange={e => setUseC(num(e.target.value))} unit="°C" />
                  </div>
                  <div className="flex-1 pb-1">
                    <p className="text-sm text-slate-600">
                      Titrated to <span className="font-bold">pH {pH.toFixed(2)}</span> at {tempC}°C, it is{' '}
                      <span className={`font-bold text-xl ${Math.abs(drift) > 0.2 ? 'text-rose-600' : 'text-teal-600'}`}>
                        pH {shifted.toFixed(2)}
                      </span>{' '}
                      at {safeNum(useC)}°C.
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      {Math.abs(drift) < 0.05
                        ? 'Negligible shift.'
                        : `Drift ${drift > 0 ? '+' : ''}${drift.toFixed(2)} pH units: the acid/base ratio is fixed once made, so pH follows the pKa.`}
                    </p>
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-slate-400 px-1 leading-relaxed">
                pKa at each temperature from the van 't Hoff equation with the standard enthalpy and
                heat capacity of ionization, not a single linear coefficient. Values from Goldberg,
                Kishore &amp; Lennen, J. Phys. Chem. Ref. Data 31:231 (2002), a NIST critical evaluation.
              </p>
            </div>
            )}
          </Card>

          <Card title="Tris and temperature">
            <p className="text-sm text-slate-600 leading-relaxed">
              Tris shifts about −0.028 pH units per °C: pH 8.0 at the bench is about 8.6 at 4 °C and
              7.7 at 37 °C. HEPES and phosphate shift about a fifth and a tenth as much.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default BufferSelector;
