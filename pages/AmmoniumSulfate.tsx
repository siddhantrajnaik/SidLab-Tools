import React, { useState } from 'react';
import { Printer, AlertTriangle, Info } from 'lucide-react';
import { PageHeader, Card, Input, Select, Button } from '../components/UI';
import { safeNum } from '../utils';
import { ammoniumSulfate, SAT_TABLE } from '../lib/ammsulfate';

const num = (v: string): number | '' => (v === '' ? '' : parseFloat(v));
const sig = (v: number) => v.toPrecision(4);

const AmmoniumSulfate: React.FC = () => {
  const [s1, setS1] = useState<number | ''>(0);
  const [s2, setS2] = useState<number | ''>(50);
  const [temp, setTemp] = useState('20');
  const [vol, setVol] = useState<number | ''>(100);

  const empty = s1 === '' || s2 === '' || vol === '';
  const r = ammoniumSulfate({ s1: safeNum(s1), s2: safeNum(s2), tempC: parseFloat(temp), volumeMl: safeNum(vol) });
  const d = SAT_TABLE.find(t => t.tempC === parseFloat(temp))!;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ammonium sulfate precipitation"
        description="Solid ammonium sulfate to add to move a solution from one percent saturation to another."
        action={<Button variant="outline" onClick={() => window.print()} icon={<Printer size={16} />}>Print</Button>}
      />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5">
          <Card title="Solution">
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <Input label="Starting saturation" value={s1} onChange={e => setS1(num(e.target.value))} unit="%" />
                <Input label="Final saturation" value={s2} onChange={e => setS2(num(e.target.value))} unit="%" />
              </div>
              <Input label="Starting volume" value={vol} onChange={e => setVol(num(e.target.value))} unit="mL" />
              <Select label="Temperature" value={temp} onChange={e => setTemp(e.target.value)}>
                {SAT_TABLE.map(t => <option key={t.tempC} value={t.tempC}>{t.tempC} °C</option>)}
              </Select>
              <div className="flex items-start text-xs text-slate-500 leading-relaxed">
                <Info className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0 text-slate-400" />
                <p>
                  Wingfield tabulates the constants at 0, 10, 20 and 25 °C only. Use the temperature at which
                  you will work, since the amount to add rises with temperature. Percent saturation is
                  relative to saturation at that same temperature.
                </p>
              </div>
            </div>
          </Card>
        </div>
        <div className="lg:col-span-7">
          <Card title="Amount to add" className="bg-slate-50 h-full">
            {empty ? (
              <p className="text-sm text-slate-500">Enter both saturations and a volume.</p>
            ) : r.error ? (
              <div className="flex items-start p-4 rounded-xl bg-amber-50 text-amber-800 text-sm border border-amber-100">
                <AlertTriangle className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0" /> {r.error}
              </div>
            ) : (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
                    <p className="text-xs font-medium text-slate-500 mb-1">Solid (NH₄)₂SO₄ for {safeNum(vol)} mL</p>
                    <p className="text-3xl font-bold text-violet-600">{sig(r.grams!)} g</p>
                    <p className="text-xs text-slate-500 mt-1">{sig(r.gramsPerLitre!)} g per litre</p>
                  </div>
                  <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
                    <p className="text-xs font-medium text-slate-500 mb-1">Or saturated solution</p>
                    {r.satVolumeMl !== undefined ? (
                      <>
                        <p className="text-3xl font-bold text-slate-800">{sig(r.satVolumeMl)} mL</p>
                        <p className="text-xs text-slate-500 mt-1">of a fully saturated solution at the same temperature</p>
                      </>
                    ) : (
                      <p className="text-sm text-slate-500 mt-2">Not possible for 100%: use solid.</p>
                    )}
                  </div>
                </div>
                <div className="text-xs font-mono text-slate-500 bg-white p-4 rounded-xl border border-slate-100 space-y-1">
                  <p>P = specific volume × Gsat / 1000 = {d.specVol} × {d.gSat} / 1000 = {r.p!.toFixed(4)}</p>
                  <p>g per litre = Gsat (S2 − S1) / (1 − P × S2) = {d.gSat} × ({safeNum(s2) / 100} − {safeNum(s1) / 100}) / (1 − {r.p!.toFixed(4)} × {safeNum(s2) / 100})</p>
                  <p>mL saturated = V (S2 − S1) / (1 − S2)</p>
                </div>
                <p className="text-xs text-slate-500">
                  Add the solid slowly with stirring so the local concentration does not spike. The volume
                  of the mixture grows by about {d.specVol} mL per gram added. Tables printed in other
                  references may differ by a few grams per litre because they use different volume
                  assumptions.
                </p>
              </div>
            )}
          </Card>
        </div>
      </div>
      <p className="text-xs text-slate-500">
        Source: Wingfield PT, Protein precipitation using ammonium sulfate, Current Protocols in Protein
        Science, Appendix 3F (2001), doi:10.1002/0471140864.psa03fs13. Constants from its Table A.3F.1
        (Dawson et al. 1986).
      </p>
    </div>
  );
};

export default AmmoniumSulfate;
