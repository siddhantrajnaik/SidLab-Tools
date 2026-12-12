import React, { useState } from 'react';
import { Printer, AlertTriangle } from 'lucide-react';
import { PageHeader, Card, Select, Button } from '../components/UI';
import { formatScientific } from '../utils';
import { lodFromCurve, SigmaSource } from '../lib/lod';

const area = 'block w-full rounded-2xl border-slate-200 bg-slate-50 py-3 px-4 font-mono text-sm focus:bg-white focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20';
const f = (v: number) => formatScientific(v, 3);

const DetectionLimit: React.FC = () => {
  const [conc, setConc] = useState('');
  const [resp, setResp] = useState('');
  const [blank, setBlank] = useState('');
  const [source, setSource] = useState<SigmaSource>('residual');
  const [unit, setUnit] = useState('');

  const empty = conc.trim() === '' && resp.trim() === '';
  const res = lodFromCurve(conc, resp, source, blank);
  const u = unit.trim() ? ` ${unit.trim()}` : '';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Detection and quantitation limit"
        description="LOD and LOQ from a calibration curve by the ICH Q2(R1) slope method."
        action={<Button variant="outline" onClick={() => window.print()} icon={<Printer size={16} />}>Print</Button>}
      />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5">
          <Card title="Calibration curve">
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-sm font-semibold text-slate-900 ml-1">Concentration</span>
                  <span className="block text-xs text-slate-400 ml-1 mb-2">one per row</span>
                  <textarea value={conc} onChange={e => setConc(e.target.value)} rows={8} spellCheck={false} className={area} />
                </label>
                <label className="block">
                  <span className="text-sm font-semibold text-slate-900 ml-1">Response</span>
                  <span className="block text-xs text-slate-400 ml-1 mb-2">same rows</span>
                  <textarea value={resp} onChange={e => setResp(e.target.value)} rows={8} spellCheck={false} className={area} />
                </label>
              </div>
              <Select label="σ, the standard deviation of the response" value={source} onChange={e => setSource(e.target.value as SigmaSource)}>
                <option value="residual">Residual SD of the regression line</option>
                <option value="intercept">SD of the y-intercept (standard error of the intercept)</option>
                <option value="blank">SD of blank responses</option>
              </Select>
              {source === 'blank' && (
                <label className="block">
                  <span className="text-sm font-semibold text-slate-900 ml-1">Blank responses</span>
                  <span className="block text-xs text-slate-400 ml-1 mb-2">one per row</span>
                  <textarea value={blank} onChange={e => setBlank(e.target.value)} rows={4} spellCheck={false} className={area} />
                </label>
              )}
              <div className="flex flex-col space-y-1.5">
                <label className="text-sm font-medium text-slate-900">Concentration unit (optional)</label>
                <input value={unit} onChange={e => setUnit(e.target.value)} placeholder="ng/mL"
                  className="block w-full rounded-lg border border-slate-300 bg-white py-2.5 px-3 text-slate-900 focus:outline-none focus:border-pink-500 focus:ring-2 focus:ring-pink-500/20 sm:text-sm" />
              </div>
            </div>
          </Card>
        </div>

        <div className="lg:col-span-7">
          <Card title="Limits" className="bg-slate-50 h-full">
            {empty ? (
              <p className="text-sm text-slate-500">Paste concentrations and responses, one pair per row.</p>
            ) : 'error' in res ? (
              <div className="flex items-start p-4 rounded-xl bg-amber-50 text-amber-800 text-sm border border-amber-100">
                <AlertTriangle className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0" /> {res.error}
              </div>
            ) : (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
                    <p className="text-xs font-medium text-slate-500 mb-1">Detection limit (LOD)</p>
                    <p className="text-3xl font-bold text-violet-600">{f(res.dl)}</p>
                    <p className="text-xs text-slate-500 mt-1">{u.trim() || 'concentration units'}</p>
                  </div>
                  <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
                    <p className="text-xs font-medium text-slate-500 mb-1">Quantitation limit (LOQ)</p>
                    <p className="text-3xl font-bold text-slate-800">{f(res.ql)}</p>
                    <p className="text-xs text-slate-500 mt-1">{u.trim() || 'concentration units'}</p>
                  </div>
                </div>
                <div className="text-xs font-mono text-slate-500 bg-white p-4 rounded-xl border border-slate-100 space-y-1">
                  <p>LOD = 3.3 σ / S = 3.3 × {f(res.sigma)} / {f(res.fit.slope)} = {f(res.dl)}{u}</p>
                  <p>LOQ = 10 σ / S = 10 × {f(res.sigma)} / {f(res.fit.slope)} = {f(res.ql)}{u}</p>
                </div>
                <div className="text-xs text-slate-600 space-y-1">
                  <p>Fit over {res.fit.n} points: slope {f(res.fit.slope)}, intercept {f(res.fit.intercept)}, R² {res.fit.r2.toPrecision(5)}.</p>
                  <p>Residual SD {f(res.fit.residualSd)}; standard error of the intercept {f(res.fit.interceptSe)}.</p>
                  {res.dropped > 0 && <p className="text-amber-700">{res.dropped} row(s) with a missing or non-numeric cell were left out.</p>}
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>
      <Card title="Notes">
        <p className="text-xs text-slate-500 leading-relaxed">
          ICH Q2(R1) sections 6.3 and 7.3. The guideline asks for a curve made with samples near the DL and QL, not across the
          full working range; a wide curve inflates σ and the limits. It also says a calculated limit may be confirmed by analysing samples
          prepared at that level. Ordinary least squares is used, so a curve with unequal variance across its range will mislead.
        </p>
      </Card>
    </div>
  );
};

export default DetectionLimit;
