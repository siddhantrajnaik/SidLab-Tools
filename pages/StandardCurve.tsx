import React, { useMemo, useState } from 'react';
import { Printer, AlertTriangle, Info } from 'lucide-react';
import { PageHeader, Card, Button } from '../components/UI';
import { formatScientific } from '../utils';
import { fitStandards, readUnknown, parseRows, evalPoly, Model } from '../lib/stdcurve';

const EXAMPLE_STD = '0\t0.041\n0\t0.047\n125\t0.115\n250\t0.183\n250\t0.185\n500\t0.312\n750\t0.425\n1000\t0.533\n1500\t0.699\n2000\t0.834';
const EXAMPLE_UNK = '0.250\n0.510\n0.690\t10';

const W = 360, H = 220, M = 36;

const StandardCurve: React.FC = () => {
  const [stdText, setStdText] = useState(EXAMPLE_STD);
  const [unkText, setUnkText] = useState(EXAMPLE_UNK);
  const [model, setModel] = useState<Model>('linear');
  const [subtract, setSubtract] = useState(true);
  const [unit, setUnit] = useState('µg/mL');

  const std = useMemo(() => parseRows(stdText, 2), [stdText]);
  const unk = useMemo(() => parseRows(unkText, 1, 2), [unkText]);
  const res = useMemo(
    () => fitStandards(std.rows.map(r => ({ conc: r[0], abs: r[1] })), model, subtract),
    [std, model, subtract],
  );
  const fit = res.fit;
  const readings = fit ? unk.rows.map(r => ({ r, out: readUnknown(fit, r[0], r[1] ?? 1) })) : [];

  const plot = (() => {
    if (!fit) return null;
    const xMax = fit.concMax * 1.05;
    const yMax = Math.max(fit.absMax, ...readings.map(x => x.out.corrected)) * 1.1 || 1;
    const sx = (x: number) => M + (x / xMax) * (W - M - 10);
    const sy = (y: number) => H - M - (Math.max(0, y) / yMax) * (H - M - 10);
    const path = Array.from({ length: 61 }, (_, i) => {
      const x = (xMax * i) / 60;
      return `${i === 0 ? 'M' : 'L'}${sx(x).toFixed(1)},${sy(evalPoly(fit.coeffs, x)).toFixed(1)}`;
    }).join(' ');
    return { sx, sy, path, xMax, yMax };
  })();

  const label = 'text-sm font-medium text-slate-900';
  const area = 'block w-full rounded-lg border border-slate-300 bg-white p-3 font-mono text-xs text-slate-900 focus:outline-none focus:border-pink-500 focus:ring-2 focus:ring-pink-500/20';
  const eq = fit
    ? fit.model === 'linear'
      ? `A = ${formatScientific(fit.coeffs[0], 3)} + ${formatScientific(fit.coeffs[1], 3)} × c`
      : `A = ${formatScientific(fit.coeffs[0], 3)} + ${formatScientific(fit.coeffs[1], 3)} × c + ${formatScientific(fit.coeffs[2], 3)} × c²`
    : '';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Standard curve"
        description="Fit Bradford or BCA standards and read unknown concentrations from the curve."
        action={<Button variant="outline" onClick={() => window.print()} icon={<Printer size={16} />}>Print</Button>}
      />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-6">
          <Card title="Standards">
            <div className="space-y-4">
              <div className="flex flex-col space-y-1.5">
                <label htmlFor="std" className={label}>Concentration and absorbance, one pair per line</label>
                <textarea id="std" rows={9} className={area} value={stdText} onChange={e => setStdText(e.target.value)} />
                {std.skipped.length > 0 && <p className="text-xs text-amber-700">Line {std.skipped.join(', ')} skipped: not two numbers. Other lines are unaffected.</p>}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col space-y-1.5">
                  <span className={label}>Fit</span>
                  <div className="flex bg-slate-100 p-1 rounded-xl">
                    {(['linear', 'quadratic'] as Model[]).map(m => (
                      <button key={m} onClick={() => setModel(m)} className={`flex-1 py-1.5 text-sm font-bold rounded-lg ${model === m ? 'bg-white shadow-sm text-violet-600' : 'text-slate-500'}`}>{m}</button>
                    ))}
                  </div>
                </div>
                <div className="flex flex-col space-y-1.5">
                  <label htmlFor="unit" className={label}>Unit label</label>
                  <input id="unit" className="block w-full rounded-lg border border-slate-300 py-2 px-3 text-sm" value={unit} onChange={e => setUnit(e.target.value)} />
                </div>
              </div>
              <label className="flex items-center text-sm text-slate-700">
                <input type="checkbox" className="mr-2" checked={subtract} onChange={e => setSubtract(e.target.checked)} />
                Subtract the zero standard from every reading
              </label>
              <div className="flex items-start text-xs text-slate-500 leading-relaxed">
                <Info className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0 text-slate-400" />
                <p>
                  Replicates at one concentration are averaged before fitting. With subtraction on, the zero
                  standard is used as the blank and not fitted as a point. Concentrations may be in any unit;
                  results come out in the same one.
                </p>
              </div>
            </div>
          </Card>
          <Card title="Unknowns">
            <div className="flex flex-col space-y-1.5">
              <label htmlFor="unk" className={label}>Absorbance, optionally followed by a dilution factor</label>
              <textarea id="unk" rows={5} className={area} value={unkText} onChange={e => setUnkText(e.target.value)} />
              {unk.skipped.length > 0 && <p className="text-xs text-amber-700">Line {unk.skipped.join(', ')} skipped: not a number.</p>}
            </div>
          </Card>
        </div>

        <div className="lg:col-span-7 space-y-6">
          <Card title="Curve" className="bg-slate-50">
            {res.error ? (
              <div className="flex items-start p-4 rounded-xl bg-amber-50 text-amber-800 text-sm border border-amber-100">
                <AlertTriangle className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0" /> {res.error}
              </div>
            ) : fit && plot ? (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-white p-4 rounded-2xl border border-slate-100">
                    <p className="text-xs text-slate-500">R²</p>
                    <p className="text-2xl font-bold text-violet-600">{Number.isFinite(fit.r2) ? fit.r2.toFixed(4) : 'n/a'}</p>
                  </div>
                  <div className="bg-white p-4 rounded-2xl border border-slate-100">
                    <p className="text-xs text-slate-500">Points fitted</p>
                    <p className="text-2xl font-bold text-slate-800">{fit.points.length}</p>
                  </div>
                  <div className="bg-white p-4 rounded-2xl border border-slate-100">
                    <p className="text-xs text-slate-500">Residual SD (A)</p>
                    <p className="text-2xl font-bold text-slate-800">{fit.residualSd !== undefined ? formatScientific(fit.residualSd, 2) : 'n/a'}</p>
                  </div>
                </div>
                <svg viewBox={`0 0 ${W} ${H}`} className="w-full bg-white rounded-xl border border-slate-100" role="img" aria-label="Standard curve">
                  <line x1={M} y1={H - M} x2={W - 10} y2={H - M} stroke="#94a3b8" />
                  <line x1={M} y1={10} x2={M} y2={H - M} stroke="#94a3b8" />
                  <text x={W / 2} y={H - 8} textAnchor="middle" fontSize="10" fill="#64748b">Concentration ({unit})</text>
                  <text x={10} y={H / 2} fontSize="10" fill="#64748b" transform={`rotate(-90 10 ${H / 2})`} textAnchor="middle">Absorbance{fit.blank ? ' (blank-corrected)' : ''}</text>
                  <text x={M} y={H - M + 12} fontSize="9" fill="#64748b" textAnchor="middle">0</text>
                  <text x={W - 10} y={H - M + 12} fontSize="9" fill="#64748b" textAnchor="end">{formatScientific(plot.xMax, 0)}</text>
                  <text x={M - 4} y={plot.sy(plot.yMax) + 8} fontSize="9" fill="#64748b" textAnchor="end">{plot.yMax.toPrecision(2)}</text>
                  <path d={plot.path} fill="none" stroke="#7c3aed" strokeWidth="1.5" />
                  {fit.points.map((p, i) => <circle key={i} cx={plot.sx(p.conc)} cy={plot.sy(p.abs)} r="3.5" fill="#0f172a" />)}
                  {readings.filter(x => x.out.conc !== undefined).map((x, i) => (
                    <circle key={i} cx={plot.sx(x.out.conc!)} cy={plot.sy(x.out.corrected)} r="4" fill="none" stroke={x.out.flag ? '#b45309' : '#db2777'} strokeWidth="2" />
                  ))}
                </svg>
                <p className="text-xs text-slate-500">Black dots are the standards, circles are the unknowns.</p>
                <p className="text-xs font-mono text-slate-500 bg-white p-4 rounded-xl border border-slate-100">
                  {eq}{fit.blank ? `  (after subtracting the zero standard, A = ${fit.blank.toPrecision(3)})` : ''}
                </p>
                {fit.warnings.map((w, i) => (
                  <div key={i} className="flex items-start p-3 rounded-xl bg-amber-50 text-amber-800 text-xs border border-amber-100">
                    <AlertTriangle className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0" /> {w}
                  </div>
                ))}
              </div>
            ) : null}
          </Card>

          {fit && (
            <Card title="Results">
              {readings.length === 0 ? (
                <p className="text-sm text-slate-500">Enter at least one absorbance.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="text-slate-500 text-xs">
                      <tr>
                        <th className="py-2 text-left font-semibold">Absorbance</th>
                        <th className="py-2 text-right font-semibold">Measured ({unit})</th>
                        <th className="py-2 text-right font-semibold">× dilution</th>
                        <th className="py-2 text-right font-semibold">Original ({unit})</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {readings.map(({ r, out }, i) => (
                        <React.Fragment key={i}>
                          <tr className={out.flag ? 'bg-amber-50' : ''}>
                            <td className="py-2 font-mono">{r[0]}</td>
                            <td className="py-2 text-right font-mono">{out.conc !== undefined ? out.conc.toPrecision(4) : '—'}</td>
                            <td className="py-2 text-right font-mono text-slate-500">{r[1] ?? 1}</td>
                            <td className="py-2 text-right font-mono font-bold text-violet-600">{out.concUndiluted !== undefined ? out.concUndiluted.toPrecision(4) : '—'}</td>
                          </tr>
                          {out.note && <tr><td colSpan={4} className="pb-2 text-xs text-amber-700">{out.note}</td></tr>}
                        </React.Fragment>
                      ))}
                    </tbody>
                  </table>
                  <p className="text-xs text-slate-500 mt-3">
                    Standards span {fit.concMin} to {fit.concMax} {unit}. Readings outside the standards' absorbance range are extrapolated and flagged.
                  </p>
                </div>
              )}
            </Card>
          )}
        </div>
      </div>
      <p className="text-xs text-slate-500">
        Handling of blanks, replicates and fit choice follows Thermo Fisher's protein assay data analysis
        guidance. The fit is ordinary least squares. R² close to 1 does not show the model is right; look
        at where the standards sit relative to the curve.
      </p>
    </div>
  );
};

export default StandardCurve;
