import React, { useState } from 'react';
import { Printer, AlertTriangle, Info } from 'lucide-react';
import { PageHeader, Card, Input, Button } from '../components/UI';
import { safeNum } from '../utils';
import { planDigest, MAX_GLYCEROL_PCT, NEB_STORAGE_GLYCEROL_PCT } from '../lib/digest';

const num = (v: string): number | '' => (v === '' ? '' : parseFloat(v));
const given = (v: number | ''): number => (v === '' ? NaN : safeNum(v));
const ul = (v: number) => `${v.toPrecision(3)} µL`;

const Digest: React.FC = () => {
  const [mass, setMass] = useState<number | ''>(1);
  const [conc, setConc] = useState<number | ''>('');
  const [upg, setUpg] = useState<number | ''>(10);
  const [enzUnits, setEnzUnits] = useState<number | ''>(10);
  const [glyc, setGlyc] = useState<number | ''>(NEB_STORAGE_GLYCEROL_PCT);
  const [total, setTotal] = useState<number | ''>(50);

  const p = planDigest({
    massUg: given(mass), dnaConcNgUl: given(conc), unitsPerUg: given(upg),
    enzymeUnitsPerUl: given(enzUnits), totalUl: given(total), enzymeGlycerolPct: given(glyc),
  });
  const blank = Number.isNaN(p.units);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Restriction digest set-up"
        description="Enzyme, buffer, DNA and water volumes, with a check on glycerol from the enzyme."
        action={<Button variant="outline" onClick={() => window.print()} icon={<Printer size={16} />}>Print</Button>}
      />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5">
          <Card title="Reaction">
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <Input label="DNA to cut" value={mass} onChange={e => setMass(num(e.target.value))} unit="µg" />
                <Input label="DNA concentration" value={conc} onChange={e => setConc(num(e.target.value))} unit="ng/µL" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Input label="Units per µg DNA" value={upg} onChange={e => setUpg(num(e.target.value))} unit="U/µg" />
                <Input label="Total volume" value={total} onChange={e => setTotal(num(e.target.value))} unit="µL" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Input label="Enzyme concentration" value={enzUnits} onChange={e => setEnzUnits(num(e.target.value))} unit="U/µL" />
                <Input label="Glycerol in enzyme stock" value={glyc} onChange={e => setGlyc(num(e.target.value))} unit="%" />
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Defaults are NEB's typical reaction: 1 µg DNA, 10 units, 50 µL. Enzyme concentration is on the product page; most NEB enzymes are 10 or 20 U/µL in 50% glycerol.
              </p>
            </div>
          </Card>
        </div>
        <div className="lg:col-span-7">
          <Card title="Set-up" className="bg-slate-50 h-full">
            <div className="space-y-5">
              {blank && <p className="text-sm text-slate-500">{p.error}</p>}
              {!blank && p.error && (
                <div className="flex items-start p-4 rounded-xl bg-red-50 text-red-800 text-sm border border-red-100">
                  <AlertTriangle className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0" /> {p.error}
                </div>
              )}
              {p.warnings.map((w, i) => (
                <div key={i} className="flex items-start p-4 rounded-xl bg-amber-50 text-amber-800 text-sm border border-amber-100">
                  <AlertTriangle className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0" /> {w}
                </div>
              ))}
              {!blank && (
                <>
                  <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-x-auto">
                    <table className="w-full text-sm">
                      <tbody className="divide-y divide-slate-100">
                        <tr><td className="p-3 text-slate-700">DNA</td><td className="p-3 text-right font-mono font-bold">{ul(p.dnaUl)}</td></tr>
                        <tr><td className="p-3 text-slate-700">10X buffer</td><td className="p-3 text-right font-mono font-bold">{ul(p.bufferUl)}</td></tr>
                        <tr><td className="p-3 text-slate-700">Enzyme ({p.units.toPrecision(3)} units)</td><td className="p-3 text-right font-mono font-bold text-violet-600">{ul(p.enzymeUl)}</td></tr>
                        <tr><td className="p-3 text-slate-700">Nuclease-free water</td><td className="p-3 text-right font-mono font-bold">{p.waterUl >= 0 ? ul(p.waterUl) : '—'}</td></tr>
                        <tr className="bg-slate-50"><td className="p-3 font-semibold text-slate-700">Total</td><td className="p-3 text-right font-mono font-bold">{safeNum(total)} µL</td></tr>
                      </tbody>
                    </table>
                  </div>
                  <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
                    <p className="text-xs font-medium text-slate-500 mb-1">Glycerol from the enzyme</p>
                    <p className={`text-3xl font-bold ${p.glycerolPct > MAX_GLYCEROL_PCT ? 'text-amber-700' : 'text-slate-800'}`}>{p.glycerolPct.toPrecision(3)}%</p>
                    <p className="text-xs text-slate-500 mt-1">Enzyme is {(p.enzymeFraction * 100).toPrecision(3)}% of the volume. NEB lists glycerol above {MAX_GLYCEROL_PCT}% as a cause of star activity.</p>
                  </div>
                  <p className="text-xs font-mono text-slate-500 bg-white p-4 rounded-xl border border-slate-100 leading-relaxed">
                    units = µg × U/µg = {safeNum(mass)} × {safeNum(upg)}<br />
                    enzyme µL = units / (U/µL)<br />
                    glycerol % = enzyme µL × stock glycerol % / total µL<br />
                    DNA µL = µg × 1000 / (ng/µL); buffer = total / 10
                  </p>
                </>
              )}
              <div className="flex items-start text-xs text-slate-500 leading-relaxed">
                <Info className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0 text-slate-400" />
                <p>
                  One unit digests 1 µg of substrate DNA in 50 µL in 60 minutes (NEB's definition), so a plasmid or a site-poor
                  substrate can need more. Glycerol carried in with the DNA solution is not counted. NEB's own example of the
                  glycerol trap: 1 µL each of two enzymes in a 20 µL double digest is already 5% glycerol, which is why NEB
                  recommends a 50 µL reaction and as few units as will fully cut. Source: NEB, Optimizing Restriction Endonuclease Reactions and Star Activity guidelines.
                </p>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Digest;
