import React, { useState } from 'react';
import { Printer, AlertTriangle, Info, Plus, X } from 'lucide-react';
import { PageHeader, Card, Input, Button, Select } from '../components/UI';
import { safeNum } from '../utils';
import { SALTS, ionsFromSalts, ionicStrength, daviesGamma, DAVIES_A_25C, DAVIES_VALID_UP_TO, Ion } from '../lib/ionic';

const num = (v: string): number | '' => (v === '' ? '' : parseFloat(v));
const sig = (v: number, n = 3) => parseFloat(v.toPrecision(n)).toString();

interface SaltRow { id: number; saltId: string; mM: number | '' }
interface IonRow { id: number; name: string; mM: number | ''; charge: number | '' }

const IonicStrength: React.FC = () => {
  const [salts, setSalts] = useState<SaltRow[]>([{ id: 1, saltId: 'NaCl', mM: 150 }]);
  const [custom, setCustom] = useState<IonRow[]>([]);
  const [next, setNext] = useState(2);

  const ions: (Ion & { name: string })[] = [
    ...ionsFromSalts(salts.map(r => ({ saltId: r.saltId, conc: safeNum(r.mM) / 1000 }))),
    ...custom
      .filter(r => safeNum(r.mM) > 0 && r.charge !== '' && safeNum(r.charge) !== 0)
      .map(r => ({ name: r.name || `ion (${safeNum(r.charge) > 0 ? "+" : ""}${safeNum(r.charge)})`, conc: safeNum(r.mM) / 1000, charge: safeNum(r.charge) })),
  ];
  const I = ionicStrength(ions);

  // One line per distinct species: same name and charge pooled.
  const species = new Map<string, { name: string; charge: number; conc: number }>();
  for (const i of ions) {
    const key = `${i.name}|${i.charge}`;
    const cur = species.get(key);
    if (cur) cur.conc += i.conc; else species.set(key, { name: i.name, charge: i.charge, conc: i.conc });
  }
  const rows = Array.from(species.values());
  const update = (id: number, patch: Partial<SaltRow>) => setSalts(s => s.map(r => (r.id === id ? { ...r, ...patch } : r)));
  const updateIon = (id: number, patch: Partial<IonRow>) => setCustom(s => s.map(r => (r.id === id ? { ...r, ...patch } : r)));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ionic strength"
        description="Ionic strength of a salt mixture and Davies activity coefficients at 25 °C."
        action={<Button variant="outline" onClick={() => window.print()} icon={<Printer size={16} />}>Print</Button>}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-6">
          <Card title="Salts (fully dissociated)">
            <div className="space-y-3">
              {salts.map(r => (
                <div key={r.id} className="grid grid-cols-12 gap-2 items-end">
                  <div className="col-span-6">
                    <Select label="Salt" value={r.saltId} onChange={e => update(r.id, { saltId: e.target.value })}>
                      {SALTS.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                    </Select>
                  </div>
                  <div className="col-span-5">
                    <Input label="Conc." value={r.mM} onChange={e => update(r.id, { mM: num(e.target.value) })} unit="mM" />
                  </div>
                  <button aria-label="Remove salt" onClick={() => setSalts(s => s.filter(x => x.id !== r.id))} className="col-span-1 pb-3 text-slate-400 hover:text-slate-700">
                    <X size={16} />
                  </button>
                </div>
              ))}
              <Button variant="outline" size="sm" icon={<Plus size={14} />} onClick={() => { setSalts(s => [...s, { id: next, saltId: 'NaCl', mM: '' }]); setNext(n => n + 1); }}>
                Add salt
              </Button>
            </div>
          </Card>

          <Card title="Other ions">
            <div className="space-y-3">
              {custom.map(r => (
                <div key={r.id} className="grid grid-cols-12 gap-2 items-end">
                  <div className="col-span-4 flex flex-col space-y-1.5">
                    <label className="text-sm font-medium text-slate-900">Name</label>
                    <input type="text" value={r.name} onChange={e => updateIon(r.id, { name: e.target.value })}
                      className="block w-full rounded-lg border border-slate-300 bg-white py-2.5 px-3 text-slate-900 focus:outline-none focus:border-pink-500 focus:ring-2 focus:ring-pink-500/20 sm:text-sm" />
                  </div>
                  <div className="col-span-4"><Input label="Conc." value={r.mM} onChange={e => updateIon(r.id, { mM: num(e.target.value) })} unit="mM" /></div>
                  <div className="col-span-3"><Input label="Charge" value={r.charge} onChange={e => updateIon(r.id, { charge: num(e.target.value) })} /></div>
                  <button aria-label="Remove ion" onClick={() => setCustom(s => s.filter(x => x.id !== r.id))} className="col-span-1 pb-3 text-slate-400 hover:text-slate-700">
                    <X size={16} />
                  </button>
                </div>
              ))}
              <Button variant="outline" size="sm" icon={<Plus size={14} />} onClick={() => { setCustom(s => [...s, { id: next, name: '', mM: '', charge: '' }]); setNext(n => n + 1); }}>
                Add ion
              </Button>
              <div className="flex items-start text-xs text-slate-500 leading-relaxed">
                <Info className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0 text-slate-400" />
                <p>
                  For a buffer, enter the concentration of each charged species at your pH (for example HPO₄²⁻ with charge −2 and
                  H₂PO₄⁻ with −1). Neutral species and weak acids count only through the ions they form.
                </p>
              </div>
            </div>
          </Card>
        </div>

        <div className="lg:col-span-7">
          <Card title="Result" className="bg-slate-50 h-full">
            {rows.length === 0 ? (
              <p className="text-sm text-slate-500">Enter a concentration for at least one salt or ion.</p>
            ) : (
              <div className="space-y-5">
                <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
                  <p className="text-xs font-medium text-slate-500 mb-1">Ionic strength</p>
                  <p className="text-3xl font-bold text-indigo-600">{sig(I, 4)} <span className="text-base font-medium text-slate-400">mol/L</span></p>
                </div>
                {I > DAVIES_VALID_UP_TO && (
                  <div className="flex items-start p-4 rounded-xl bg-amber-50 text-amber-800 text-sm border border-amber-100">
                    <AlertTriangle className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0" />
                    Above about {DAVIES_VALID_UP_TO} M the Davies equation is outside its range; treat the coefficients as indicative only.
                  </div>
                )}
                <div className="overflow-x-auto bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
                  <table className="w-full text-sm">
                    <thead className="text-slate-500 text-xs">
                      <tr>
                        <th className="py-2 text-left font-semibold">Ion</th>
                        <th className="py-2 text-right font-semibold">Charge</th>
                        <th className="py-2 text-right font-semibold">mM</th>
                        <th className="py-2 text-right font-semibold">γ (Davies)</th>
                        <th className="py-2 text-right font-semibold">Activity, mM</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {rows.map(s => {
                        const g = daviesGamma(s.charge, I);
                        return (
                          <tr key={`${s.name}|${s.charge}`}>
                            <td className="py-2 font-bold text-slate-700">{s.name}</td>
                            <td className="py-2 text-right font-mono">{s.charge > 0 ? '+' : ''}{s.charge}</td>
                            <td className="py-2 text-right font-mono">{sig(s.conc * 1000, 4)}</td>
                            <td className="py-2 text-right font-mono text-indigo-600">{sig(g, 3)}</td>
                            <td className="py-2 text-right font-mono">{sig(g * s.conc * 1000, 3)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <p className="text-xs font-mono text-slate-500 bg-white p-4 rounded-xl border border-slate-100 leading-relaxed">
                  I = ½ Σ c<sub>i</sub> z<sub>i</sub>² = {sig(I, 4)} mol/L
                  <br />
                  log<sub>10</sub> γ = −{DAVIES_A_25C} z² (√I / (1 + √I) − 0.3 I)
                </p>
                <div className="flex items-start text-xs text-slate-500 leading-relaxed">
                  <Info className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0 text-slate-400" />
                  <p>
                    Davies (1962), <i>Ion Association</i>. A = {DAVIES_A_25C} is the 25 °C value for water; the coefficients are for 25 °C only. The
                    equation is empirical, usable to about 0.5 M, within about 2 % for 1:1 salts at 0.1 M and poorer for multiply charged
                    ions and ion pairs such as Mg²⁺ with SO₄²⁻ or phosphate. Concentrations are used as molar rather than molal.
                  </p>
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};

export default IonicStrength;
