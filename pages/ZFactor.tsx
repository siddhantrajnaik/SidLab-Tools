import React, { useState } from 'react';
import { Printer, AlertTriangle } from 'lucide-react';
import { PageHeader, Card, Button } from '../components/UI';
import { formatScientific } from '../utils';
import { parseReplicates, zPrime, summarize, Band } from '../lib/zfactor';

const BAND_TEXT: Record<Band, string> = {
  ideal: 'Ideal',
  excellent: 'Excellent: 1 > Z′ ≥ 0.5',
  weak: 'Weak separation: 0.5 > Z′ > 0',
  'yes/no': 'Z′ = 0: a yes/no type assay',
  overlap: 'Z′ < 0: the control distributions overlap; screening is essentially impossible',
};

const area = 'block w-full rounded-2xl border-slate-200 bg-slate-50 py-3 px-4 font-mono text-sm focus:bg-white focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20';
const f = (v: number | null | undefined) => (v === null || v === undefined || !isFinite(v) ? '—' : formatScientific(v, 3));

const ZFactor: React.FC = () => {
  const [posText, setPosText] = useState('');
  const [negText, setNegText] = useState('');
  const pos = parseReplicates(posText), neg = parseReplicates(negText);
  const empty = pos.values.length === 0 && neg.values.length === 0;
  const res = zPrime(pos.values, neg.values);
  const sp = summarize(pos.values), sn = summarize(neg.values);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Z′-factor and replicate statistics"
        description="Z′-factor, signal-to-background, mean, SD, SEM and CV from control wells."
        action={<Button variant="outline" onClick={() => window.print()} icon={<Printer size={16} />}>Print</Button>}
      />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5">
          <Card title="Control wells">
            <div className="space-y-4">
              <label className="block">
                <span className="text-sm font-semibold text-slate-900 ml-1">Positive control</span>
                <span className="block text-xs text-slate-400 ml-1 mb-2">one reading per row, pasted from the plate reader</span>
                <textarea value={posText} onChange={e => setPosText(e.target.value)} rows={7} spellCheck={false} className={area} />
              </label>
              <label className="block">
                <span className="text-sm font-semibold text-slate-900 ml-1">Negative control</span>
                <span className="block text-xs text-slate-400 ml-1 mb-2">one reading per row</span>
                <textarea value={negText} onChange={e => setNegText(e.target.value)} rows={7} spellCheck={false} className={area} />
              </label>
              {(pos.skipped > 0 || neg.skipped > 0) && (
                <p className="text-xs text-amber-700">Skipped {pos.skipped + neg.skipped} cell(s) that are not numbers.</p>
              )}
            </div>
          </Card>
        </div>

        <div className="lg:col-span-7">
          <Card title="Result" className="bg-slate-50 h-full">
            {empty ? (
              <p className="text-sm text-slate-500">Paste the readings from both control columns.</p>
            ) : 'error' in res ? (
              <div className="flex items-start p-4 rounded-xl bg-amber-50 text-amber-800 text-sm border border-amber-100">
                <AlertTriangle className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0" /> {res.error}
              </div>
            ) : (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
                    <p className="text-xs font-medium text-slate-500 mb-1">Z′-factor</p>
                    <p className="text-3xl font-bold text-violet-600">{res.zPrime.toPrecision(3)}</p>
                    <p className="text-xs text-slate-500 mt-1">{BAND_TEXT[res.band]}</p>
                  </div>
                  <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
                    <p className="text-xs font-medium text-slate-500 mb-1">Signal-to-background</p>
                    <p className="text-3xl font-bold text-slate-800">{res.signalToBackground === null ? '—' : res.signalToBackground.toPrecision(3)}</p>
                    <p className="text-xs text-slate-500 mt-1">mean positive / mean negative</p>
                  </div>
                </div>
                <p className="text-xs font-mono text-slate-500 bg-white p-4 rounded-xl border border-slate-100">
                  Z′ = 1 − 3(σp + σn) / |μp − μn| = 1 − 3({f(res.positive.sd)} + {f(res.negative.sd)}) / {f(res.window)}
                </p>
              </div>
            )}
            {(sp || sn) && (
              <div className="overflow-x-auto mt-5">
                <table className="w-full text-sm">
                  <thead className="text-slate-500 text-xs">
                    <tr>
                      <th className="py-2 text-left font-semibold">Control</th>
                      <th className="py-2 text-right font-semibold">n</th>
                      <th className="py-2 text-right font-semibold">Mean</th>
                      <th className="py-2 text-right font-semibold">SD</th>
                      <th className="py-2 text-right font-semibold">SEM</th>
                      <th className="py-2 text-right font-semibold">CV</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {([['Positive', sp], ['Negative', sn]] as const).map(([name, s]) => s && (
                      <tr key={name}>
                        <td className="py-2 font-bold text-slate-700">{name}</td>
                        <td className="py-2 text-right font-mono">{s.n}</td>
                        <td className="py-2 text-right font-mono">{f(s.mean)}</td>
                        <td className="py-2 text-right font-mono">{f(s.sd)}</td>
                        <td className="py-2 text-right font-mono">{f(s.sem)}</td>
                        <td className="py-2 text-right font-mono">{s.cv === null ? '—' : `${s.cv.toPrecision(3)}%`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="text-xs text-slate-500 mt-3">SD uses n − 1. SEM = SD / √n. CV = 100 × SD / |mean|.</p>
              </div>
            )}
          </Card>
        </div>
      </div>
      <Card title="Notes">
        <p className="text-xs text-slate-500 leading-relaxed">
          Z′ is from Zhang, Chung and Oldenburg, J Biomol Screen 4(2):67-73 (1999). It uses only the controls, so it
          describes the assay, not the screen. It assumes both controls are roughly normal; one outlier well can pull
          it down. Other thresholds seen online (for example 0.7 or 0.9 for an excellent assay) are not from that paper.
        </p>
      </Card>
    </div>
  );
};

export default ZFactor;
