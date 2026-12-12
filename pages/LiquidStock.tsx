import React, { useState } from 'react';
import { Printer, AlertTriangle, Info } from 'lucide-react';
import { PageHeader, Card, Input, Button } from '../components/UI';
import { safeNum } from '../utils';
import { parseFormula } from '../lib/formula';
import { liquidStock, stockPrep } from '../lib/liquidstock';

const num = (v: string): number | '' => (v === '' ? '' : parseFloat(v));
const sig = (v: number, n = 4) => parseFloat(v.toPrecision(n)).toString();

const LiquidStock: React.FC = () => {
  // Example values: Merck Millipore 100317, hydrochloric acid fuming 37 %, 1.19 g/cm3 at 20 °C.
  const [formula, setFormula] = useState('HCl');
  const [mwOverride, setMwOverride] = useState<number | ''>('');
  const [pct, setPct] = useState<number | ''>(37);
  const [rho, setRho] = useState<number | ''>(1.19);
  const [targetM, setTargetM] = useState<number | ''>(1);
  const [finalMl, setFinalMl] = useState<number | ''>(1000);

  const parsed = parseFormula(formula);
  const mw = mwOverride !== '' ? safeNum(mwOverride) : parsed.mass;
  const empty = [pct, rho].some(v => v === '') || mw <= 0;
  const stock = liquidStock(safeNum(pct), safeNum(rho), mw);
  const prep = stockPrep(stock.molarity, safeNum(rho), safeNum(targetM), safeNum(finalMl));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Liquid reagent stock"
        description="Molarity of a reagent from its percent and density, and the volume to dilute."
        action={<Button variant="outline" onClick={() => window.print()} icon={<Printer size={16} />}>Print</Button>}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-6">
          <Card title="Reagent">
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col space-y-1.5">
                  <label className="text-sm font-medium text-slate-900">Formula</label>
                  <input type="text" value={formula} onChange={e => setFormula(e.target.value)}
                    className="block w-full rounded-lg border border-slate-300 bg-white py-2.5 px-3 text-slate-900 focus:outline-none focus:border-pink-500 focus:ring-2 focus:ring-pink-500/20 sm:text-sm" />
                </div>
                <Input label="Molecular weight (optional)" value={mwOverride} onChange={e => setMwOverride(num(e.target.value))} unit="g/mol" />
              </div>
              <p className="text-xs text-slate-500">
                {parsed.error ? <span className="text-amber-700">{parsed.error}</span> : mw > 0 ? <>Using {sig(mw, 6)} g/mol{mwOverride === '' ? ' from the formula' : ''}.</> : 'Enter a formula or a molecular weight.'}
              </p>
              <div className="grid grid-cols-2 gap-4">
                <Input label="Assay (w/w)" value={pct} onChange={e => setPct(num(e.target.value))} unit="%" />
                <Input label="Density" value={rho} onChange={e => setRho(num(e.target.value))} unit="g/mL" />
              </div>
              <div className="flex items-start text-xs text-slate-500 leading-relaxed">
                <Info className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0 text-slate-400" />
                <p>
                  The pre-filled values are Merck 100317, hydrochloric acid fuming 37 %: 1.19 g/cm³ at 20 °C. Other Merck and
                  Sigma-Aldrich listings of the same grade give 1.18 g/mL. Density varies with temperature and lot, so use the figure
                  on your bottle or its certificate of analysis. The assay is a minimum on many labels.
                </p>
              </div>
            </div>
          </Card>
          <Card title="Solution wanted">
            <div className="grid grid-cols-2 gap-4">
              <Input label="Concentration" value={targetM} onChange={e => setTargetM(num(e.target.value))} unit="M" />
              <Input label="Final volume" value={finalMl} onChange={e => setFinalMl(num(e.target.value))} unit="mL" />
            </div>
          </Card>
        </div>

        <div className="lg:col-span-7">
          <Card title="Result" className="bg-slate-50 h-full">
            {empty ? (
              <p className="text-sm text-slate-500">Enter an assay, a density and a formula or molecular weight.</p>
            ) : stock.error ? (
              <div className="flex items-start p-4 rounded-xl bg-amber-50 text-amber-800 text-sm border border-amber-100">
                <AlertTriangle className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0" /> {stock.error}
              </div>
            ) : (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
                    <p className="text-xs font-medium text-slate-500 mb-1">Reagent molarity</p>
                    <p className="text-3xl font-bold text-indigo-600">{sig(stock.molarity, 4)}</p>
                    <p className="text-xs text-slate-500 mt-1">mol/L</p>
                  </div>
                  <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
                    <p className="text-xs font-medium text-slate-500 mb-1">Solute per mL</p>
                    <p className="text-3xl font-bold text-slate-800">{sig(stock.gramsPerMl, 4)}</p>
                    <p className="text-xs text-slate-500 mt-1">g/mL ({sig(stock.gramsPerL, 4)} g/L)</p>
                  </div>
                  <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
                    <p className="text-xs font-medium text-slate-500 mb-1">Molality</p>
                    <p className="text-3xl font-bold text-slate-800">{stock.molality === null ? '—' : sig(stock.molality, 4)}</p>
                    <p className="text-xs text-slate-500 mt-1">mol/kg solvent</p>
                  </div>
                </div>

                {prep.error ? (
                  <div className="flex items-start p-4 rounded-xl bg-amber-50 text-amber-800 text-sm border border-amber-100">
                    <AlertTriangle className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0" /> {prep.error}
                  </div>
                ) : (
                  <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
                    <p className="text-xs font-medium text-slate-500 mb-1">For {sig(safeNum(finalMl))} mL of {sig(safeNum(targetM))} M</p>
                    <p className="text-3xl font-bold text-indigo-600">{sig(prep.reagentMl, 4)} <span className="text-base font-medium text-slate-400">mL of reagent</span></p>
                    <p className="text-xs text-slate-500 mt-2">
                      or {sig(prep.reagentG, 4)} g by weight. Add to about {sig(prep.diluentMl, 4)} mL of water and make up to {sig(safeNum(finalMl))} mL
                      (volumes are not strictly additive, so top up to the mark). Add concentrated acid to water, not the reverse.
                    </p>
                  </div>
                )}

                <p className="text-xs font-mono text-slate-500 bg-white p-4 rounded-xl border border-slate-100 leading-relaxed">
                  c = 10 × w × ρ / M = 10 × {sig(safeNum(pct))} × {sig(safeNum(rho))} / {sig(mw, 6)} = {sig(stock.molarity, 4)} mol/L
                  <br />
                  V<sub>reagent</sub> = c<sub>wanted</sub> × V<sub>final</sub> / c = {sig(safeNum(targetM))} × {sig(safeNum(finalMl))} / {sig(stock.molarity, 4)}
                </p>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};

export default LiquidStock;
