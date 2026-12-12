import React, { useMemo, useState } from 'react';
import { Printer, Info, AlertTriangle } from 'lucide-react';
import { PageHeader, Card, Input, Button, Select } from '../components/UI';
import { safeNum, formatScientific } from '../utils';
import { parseCells, pairCells } from '../lib/qpcr';
import { fit4PL, logistic4, concentrationAtResponse, ic50InRange, FitResult, Fixed } from '../lib/ic50';

const num = (v: string): number | '' => (v === '' ? '' : parseFloat(v));
const EX_C = '0.001\n0.003\n0.01\n0.03\n0.1\n0.3\n1\n3\n10\n30';
const EX_Y = '98.5\n101.2\n96.8\n90.1\n71.3\n44.9\n20.7\n8.8\n4.1\n2.6';
const fmt = (n: number) => (Number.isFinite(n) ? formatScientific(n, 3) : 'n/a');

const Plot: React.FC<{ x: number[]; y: number[]; fit: FitResult }> = ({ x, y, fit }) => {
  const W = 360, H = 220, P = 34;
  const x0 = Math.floor(Math.min(...x)), x1 = Math.ceil(Math.max(...x));
  const span = Math.max(x1 - x0, 1);
  const p = fit.params;
  const lo = Math.min(p.bottom, p.top, ...y), hi = Math.max(p.bottom, p.top, ...y);
  const pad = (hi - lo) * 0.05 || 1;
  const sx = (v: number) => P + ((v - x0) / span) * (W - 2 * P);
  const sy = (v: number) => H - P - ((v - (lo - pad)) / (hi - lo + 2 * pad)) * (H - 2 * P);
  const curve = Array.from({ length: 100 }, (_, i) => x0 + (span * i) / 99).map(v => `${sx(v)},${sy(logistic4(v, p))}`).join(' ');
  const ticks = Array.from({ length: x1 - x0 + 1 }, (_, i) => x0 + i);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Response against log concentration with the fitted curve">
      <line x1={P} y1={H - P} x2={W - P} y2={H - P} stroke="#cbd5e1" />
      <line x1={P} y1={P} x2={P} y2={H - P} stroke="#cbd5e1" />
      {ticks.map(t => (
        <g key={t}>
          <line x1={sx(t)} y1={H - P} x2={sx(t)} y2={H - P + 3} stroke="#cbd5e1" />
          <text x={sx(t)} y={H - P + 14} textAnchor="middle" fontSize="9" className="fill-slate-400">10<tspan baselineShift="super" fontSize="7">{t}</tspan></text>
        </g>
      ))}
      <line x1={sx(p.logIC50)} y1={sy((p.top + p.bottom) / 2)} x2={sx(p.logIC50)} y2={H - P} stroke="#a855f7" strokeDasharray="4 4" />
      <line x1={P} y1={sy((p.top + p.bottom) / 2)} x2={sx(p.logIC50)} y2={sy((p.top + p.bottom) / 2)} stroke="#a855f7" strokeDasharray="4 4" />
      <polyline points={curve} fill="none" stroke="#7c3aed" strokeWidth="2" />
      {x.map((v, i) => <circle key={i} cx={sx(v)} cy={sy(y[i])} r="4" fill="#f59e0b" />)}
      <text x={W / 2} y={H - 4} textAnchor="middle" fontSize="10" className="fill-slate-400">concentration</text>
    </svg>
  );
};

const Ic50: React.FC = () => {
  const [cText, setCText] = useState(EX_C);
  const [yText, setYText] = useState(EX_Y);
  const [unit, setUnit] = useState('µM');
  const [fixBottom, setFixBottom] = useState(false);
  const [fixTop, setFixTop] = useState(false);
  const [bottomVal, setBottomVal] = useState<number | ''>(0);
  const [topVal, setTopVal] = useState<number | ''>(100);
  const [level, setLevel] = useState<number | ''>(50);

  const paired = useMemo(() => pairCells(parseCells(cText), parseCells(yText)), [cText, yText]);
  // A concentration of 0 or less has no logarithm: control wells are left out of the fit.
  const keep = paired.x.map((c, i) => (c > 0 ? i : -1)).filter(i => i >= 0);
  const conc = keep.map(i => paired.x[i]);
  const y = keep.map(i => paired.y[i]);
  const x = conc.map(Math.log10);
  const nonPositive = paired.x.length - keep.length;

  const fixed: Fixed = {};
  if (fixBottom && bottomVal !== '') fixed.bottom = safeNum(bottomVal);
  if (fixTop && topVal !== '') fixed.top = safeNum(topVal);
  const waitingFixed = (fixBottom && bottomVal === '') || (fixTop && topVal === '');
  const fit = waitingFixed ? null : fit4PL(x, y, fixed);
  const inRange = fit ? ic50InRange(x, fit.params.logIC50) : true;
  const abs = fit && level !== '' ? concentrationAtResponse(fit.params, safeNum(level)) : null;
  const seNaN = fit ? [fit.se.logIC50, fit.se.hill].some(s => !Number.isFinite(s)) : false;

  return (
    <div className="space-y-6">
      <PageHeader
        title="IC50 dose-response"
        description="IC50 or EC50 from a four-parameter logistic fit, with a 95% interval."
        action={<Button variant="outline" onClick={() => window.print()} icon={<Printer size={16} />}>Print</Button>}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-4">
          <Card title="Data">
            <div className="space-y-4">
              <Select label="Concentration unit" value={unit} onChange={e => setUnit(e.target.value)}>
                {['pM', 'nM', 'µM', 'mM', 'ng/mL', 'µg/mL', 'mg/mL'].map(u => <option key={u} value={u}>{u}</option>)}
              </Select>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-sm font-medium text-slate-900">Concentration</span>
                  <textarea value={cText} onChange={e => setCText(e.target.value)} rows={10} spellCheck={false}
                    className="mt-2 block w-full rounded-lg border border-slate-300 bg-white py-3 px-3 font-mono text-sm focus:outline-none focus:border-pink-500 focus:ring-2 focus:ring-pink-500/20" />
                </label>
                <label className="block">
                  <span className="text-sm font-medium text-slate-900">Response</span>
                  <textarea value={yText} onChange={e => setYText(e.target.value)} rows={10} spellCheck={false}
                    className="mt-2 block w-full rounded-lg border border-slate-300 bg-white py-3 px-3 font-mono text-sm focus:outline-none focus:border-pink-500 focus:ring-2 focus:ring-pink-500/20" />
                </label>
              </div>
              <p className="text-xs text-slate-500">
                One row per well or mean. Rows are paired; a cell that is not a number drops its own row.
                {nonPositive > 0 ? ` ${nonPositive} row${nonPositive > 1 ? 's' : ''} with concentration 0 or below left out (no logarithm).` : ''}
                {paired.dropped > 0 ? ` ${paired.dropped} incomplete row${paired.dropped > 1 ? 's' : ''} skipped.` : ''}
                {paired.unmatched > 0 ? ` The columns differ in length by ${paired.unmatched}.` : ''}
              </p>
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <p className="text-sm font-medium text-slate-900">Constrain plateaus</p>
                <div className="grid grid-cols-2 gap-3 items-end">
                  <label className="flex items-center text-sm text-slate-700"><input type="checkbox" className="mr-2" checked={fixBottom} onChange={e => setFixBottom(e.target.checked)} />Fix bottom</label>
                  <Input label="" value={bottomVal} disabled={!fixBottom} onChange={e => setBottomVal(num(e.target.value))} />
                  <label className="flex items-center text-sm text-slate-700"><input type="checkbox" className="mr-2" checked={fixTop} onChange={e => setFixTop(e.target.checked)} />Fix top</label>
                  <Input label="" value={topVal} disabled={!fixTop} onChange={e => setTopVal(num(e.target.value))} />
                </div>
                <Input label="Response level for an absolute IC50" value={level} onChange={e => setLevel(num(e.target.value))} />
              </div>
            </div>
          </Card>
        </div>

        <div className="lg:col-span-8">
          <Card title="Fit" className="bg-slate-50 h-full">
            {fit ? (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
                    <p className="text-xs font-medium text-slate-500 mb-1">IC50 (relative)</p>
                    <p className="text-3xl font-bold text-violet-600">{fmt(fit.ic50)} <span className="text-lg font-semibold">{unit}</span></p>
                    <p className="text-xs text-slate-500 mt-1">95% CI {fmt(fit.ic50CI[0])} to {fmt(fit.ic50CI[1])} {unit}</p>
                  </div>
                  <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
                    <p className="text-xs font-medium text-slate-500 mb-1">Absolute, at response {level === '' ? '—' : level}</p>
                    <p className="text-3xl font-bold text-violet-600">{abs === null ? 'n/a' : fmt(abs)} {abs !== null && <span className="text-lg font-semibold">{unit}</span>}</p>
                    <p className="text-xs text-slate-500 mt-1">{abs === null ? 'Level is outside the fitted plateaus.' : 'Concentration where the fitted curve reaches that response.'}</p>
                  </div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-100">
                  <Plot x={x} y={y} fit={fit} />
                </div>

                <table className="w-full text-sm">
                  <thead className="text-slate-500 text-xs">
                    <tr>
                      <th className="py-2 text-left font-semibold">Parameter</th>
                      <th className="py-2 text-right font-semibold">Estimate</th>
                      <th className="py-2 text-right font-semibold">Standard error</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {([['Bottom', fit.params.bottom, fit.se.bottom], ['Top', fit.params.top, fit.se.top], ['log10 IC50', fit.params.logIC50, fit.se.logIC50], ['Hill slope', fit.params.hill, fit.se.hill]] as [string, number, number][]).map(([name, v, se]) => (
                      <tr key={name}>
                        <td className="py-2">{name}</td>
                        <td className="py-2 text-right font-mono">{fmt(v)}</td>
                        <td className="py-2 text-right font-mono text-slate-500">{Number.isFinite(se) ? fmt(se) : 'fixed'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="text-xs font-mono text-slate-500">
                  y = Bottom + (Top − Bottom) / (1 + 10^((log10 IC50 − log10 c) × Hill)) · n = {fit.n}, {fit.freeParams} fitted parameters, {fit.df} degrees of freedom · R² = {parseFloat(fit.rSquared.toPrecision(4))} · residual SS = {fmt(fit.ssr)}
                </p>

                {!inRange && (
                  <div className="flex items-start p-4 rounded-xl bg-amber-50 text-amber-800 text-sm border border-amber-100">
                    <AlertTriangle className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0" />
                    The fitted IC50 lies outside the concentrations you tested, so it is an extrapolation.
                  </div>
                )}
                {seNaN && (
                  <div className="flex items-start p-4 rounded-xl bg-amber-50 text-amber-800 text-sm border border-amber-100">
                    <AlertTriangle className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0" />
                    The standard errors could not be computed; the data may not define both plateaus. Interval shown is not reliable.
                  </div>
                )}
                <div className="flex items-start text-xs text-slate-500 leading-relaxed">
                  <Info className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0 text-slate-400" />
                  <p>
                    The relative IC50 is the concentration halfway between the fitted Bottom and Top. The absolute
                    IC50 is where the curve crosses a fixed response such as 50% of control, which is the same number
                    only when the plateaus are 0 and 100. Sebaugh (2011) advises the relative IC50 unless the 100%
                    control is stable and accurate. Both need data on each side of the midpoint. Fitted by
                    Levenberg-Marquardt; estimates and standard errors match SciPy's curve_fit.
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-slate-400 text-center py-16">
                {waitingFixed ? 'Enter a value for each fixed plateau.' : `Needs at least ${5 - (fixBottom ? 1 : 0) - (fixTop ? 1 : 0)} points at distinct positive concentrations.`}
              </p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Ic50;
