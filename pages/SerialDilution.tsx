import React, { useState } from 'react';
import { Printer, AlertTriangle, Info } from 'lucide-react';
import { PageHeader, Card, Input, Button } from '../components/UI';
import { safeNum, formatScientific } from '../utils';
import { serialPlan, foldForRange, stepsForRange, MAX_TUBES } from '../lib/serial';

const num = (v: string): number | '' => (v === '' ? '' : parseFloat(v));
const ul = (v: number) => `${parseFloat(v.toPrecision(4))} µL`;

const SerialDilution: React.FC = () => {
  const [stock, setStock] = useState<number | ''>(1000);
  const [unit, setUnit] = useState('µg/mL');
  const [fold, setFold] = useState<number | ''>(10);
  const [tubes, setTubes] = useState<number | ''>(6);
  const [transfer, setTransfer] = useState<number | ''>(20);
  const [needed, setNeeded] = useState<number | ''>('');
  const [target, setTarget] = useState<number | ''>('');

  const plan = serialPlan({
    stockConc: safeNum(stock), fold: safeNum(fold), tubes: safeNum(tubes), transferUl: safeNum(transfer), neededUl: safeNum(needed),
  });
  const lastConc = plan.steps.length ? plan.steps[plan.steps.length - 1].concentration : 0;
  const foldNeeded = target === '' ? null : foldForRange(safeNum(stock), safeNum(target), safeNum(tubes));
  const tubesNeeded = target === '' ? null : stepsForRange(safeNum(stock), safeNum(target), safeNum(fold));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Serial dilution"
        description="Volumes and concentrations for a fixed-fold dilution series in any unit."
        action={<Button variant="outline" onClick={() => window.print()} icon={<Printer size={16} />}>Print</Button>}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-4">
          <Card title="Series">
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <Input label="Stock concentration" value={stock} onChange={e => setStock(num(e.target.value))} />
                <div className="flex flex-col space-y-1.5">
                  <label className="text-sm font-medium text-slate-900">Unit label</label>
                  <input type="text" value={unit} onChange={e => setUnit(e.target.value)}
                    className="block w-full rounded-lg border border-slate-300 bg-white py-2.5 px-3 text-slate-900 focus:outline-none focus:border-pink-500 focus:ring-2 focus:ring-pink-500/20 sm:text-sm" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Input label="Fold per step" value={fold} onChange={e => setFold(num(e.target.value))} unit="×" />
                <Input label="Tubes" value={tubes} onChange={e => setTubes(num(e.target.value))} />
              </div>
              <Input label="Transfer volume" value={transfer} onChange={e => setTransfer(num(e.target.value))} unit="µL" />
              <Input label="Volume needed from each tube (optional)" value={needed} onChange={e => setNeeded(num(e.target.value))} unit="µL" />
              <div className="border-t border-slate-100 pt-4">
                <Input label="Lowest concentration wanted (optional)" value={target} onChange={e => setTarget(num(e.target.value))} />
                {target !== '' && (
                  <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                    {foldNeeded === null
                      ? 'The lowest concentration must be below the stock.'
                      : <>With {safeNum(tubes)} tubes the fold is {parseFloat(foldNeeded.toPrecision(5))}; at {safeNum(fold)}-fold you need {tubesNeeded} tubes to reach it or below.</>}
                  </p>
                )}
              </div>
            </div>
          </Card>
        </div>

        <div className="lg:col-span-8">
          <Card title="Plan" className="bg-slate-50 h-full">
            {plan.error ? (
              <div className="flex items-start p-4 rounded-xl bg-amber-50 text-amber-800 text-sm border border-amber-100">
                <AlertTriangle className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0" /> {plan.error}
              </div>
            ) : (
              <div className="space-y-5">
                <div className="overflow-x-auto bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
                  <table className="w-full text-sm">
                    <thead className="text-slate-500 text-xs">
                      <tr>
                        <th className="py-2 text-left font-semibold">Tube</th>
                        <th className="py-2 text-right font-semibold">Concentration</th>
                        <th className="py-2 text-right font-semibold">Total fold</th>
                        <th className="py-2 text-right font-semibold">Transfer</th>
                        <th className="py-2 text-left font-semibold pl-3">from</th>
                        <th className="py-2 text-right font-semibold">+ diluent</th>
                        <th className="py-2 text-right font-semibold">Left</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {plan.steps.map(s => (
                        <tr key={s.tube} className={s.tooSmall || s.lowVolume ? 'bg-amber-50' : ''}>
                          <td className="py-2 font-bold text-slate-700">{s.tube}</td>
                          <td className="py-2 text-right font-mono">{formatScientific(s.concentration, 3)} {unit}</td>
                          <td className="py-2 text-right font-mono text-slate-500">{formatScientific(s.totalFold, 3)}</td>
                          <td className={`py-2 text-right font-mono font-bold ${s.tooSmall ? 'text-amber-700' : 'text-indigo-600'}`}>{ul(s.transferUl)}</td>
                          <td className="py-2 pl-3 text-slate-500">{s.tube === 1 ? 'stock' : `tube ${s.tube - 1}`}</td>
                          <td className="py-2 text-right font-mono">{ul(s.diluentUl)}</td>
                          <td className={`py-2 text-right font-mono ${s.lowVolume ? 'text-amber-700 font-bold' : 'text-slate-500'}`}>{ul(s.leftUl)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {plan.steps.some(s => s.tooSmall) && (
                  <p className="text-xs text-amber-700">Transfers under 1 µL are highlighted: pipetting error dominates there, so use a larger transfer or make an intermediate dilution.</p>
                )}
                {plan.steps.some(s => s.lowVolume) && (
                  <p className="text-xs text-amber-700">Highlighted volumes left are below the volume needed; raise the transfer volume.</p>
                )}
                <p className="text-xs font-mono text-slate-500 bg-white p-4 rounded-xl border border-slate-100">
                  C<sub>k</sub> = C<sub>0</sub> / {safeNum(fold)}<sup>k</sup> &nbsp;|&nbsp; diluent = transfer × (fold − 1) = {ul(plan.steps[0].diluentUl)} &nbsp;|&nbsp;
                  tube volume = transfer × fold = {ul(plan.steps[0].mixedUl)}
                  <br />
                  Total diluent {ul(plan.totalDiluentUl)}; stock used {ul(plan.stockUl)}; final tube {formatScientific(lastConc, 3)} {unit}.
                </p>
                <div className="flex items-start text-xs text-slate-500 leading-relaxed">
                  <Info className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0 text-slate-400" />
                  <p>
                    Each tube takes the transfer volume from the one before and is mixed before the next transfer. "Left" is the volume
                    remaining once the next tube has been made; the last tube keeps all of it. Up to {MAX_TUBES} tubes. The 1 µL warning is a
                    rule of thumb, not a pipette specification; check your pipette's stated minimum volume.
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

export default SerialDilution;
