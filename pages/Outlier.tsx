import React, { useState } from 'react';
import { Printer, Info, Flag } from 'lucide-react';
import { PageHeader, Card, Select, Button } from '../components/UI';
import { formatScientific } from '../utils';
import { parseCells } from '../lib/qpcr';
import { grubbs, dixon, describe, Alpha, ALPHAS, DIXON_N_MIN, DIXON_N_MAX } from '../lib/outlier';

const area =
  'block w-full rounded-2xl border-slate-200 bg-slate-50 py-3 px-4 font-mono text-sm focus:bg-white focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20';

const fmt = (v: number | null | undefined) =>
  v === null || v === undefined || !isFinite(v) ? '—' : formatScientific(v, 3);

const CONF: Record<Alpha, string> = { 0.1: '90%', 0.05: '95%', 0.01: '99%' };

const Outlier: React.FC = () => {
  const [text, setText] = useState('');
  const [alpha, setAlpha] = useState<Alpha>(0.05);

  const cells = parseCells(text);
  const values = cells.filter((c): c is number => c !== null);
  // parseCells returns null for a blank line too; only count cells that had text but
  // were not a number, so a stray blank line is not reported as a dropped value.
  const skipped = text.split(/\r?\n/).filter(l => l.trim() !== '' && !Number.isFinite(Number(l.trim().replace(/,/g, '')))).length;

  const stats = describe(values);
  const g = grubbs(values, alpha);
  const d = dixon(values, alpha);

  const empty = values.length === 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Outlier test (Grubbs / Dixon)"
        description="Flag a suspect replicate with Grubbs' test and Dixon's Q test at a chosen significance level."
        action={<Button variant="outline" onClick={() => window.print()} icon={<Printer size={16} />}>Print</Button>}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5">
          <Card title="Replicates">
            <div className="space-y-4">
              <label className="block">
                <span className="text-sm font-semibold text-slate-900 ml-1">Measured values</span>
                <span className="block text-xs text-slate-400 ml-1 mb-2">one per row, or a comma/space list; paste a column straight from a sheet</span>
                <textarea value={text} onChange={e => setText(e.target.value)} rows={9} spellCheck={false} className={area} />
              </label>
              <Select label="Significance level (two-sided)" value={String(alpha)} onChange={e => setAlpha(Number(e.target.value) as Alpha)}>
                {ALPHAS.map(a => (
                  <option key={a} value={a}>{`α = ${a}  (${CONF[a]} confidence)`}</option>
                ))}
              </Select>
              {skipped > 0 && (
                <p className="text-xs text-amber-700">Skipped {skipped} cell(s) that are not numbers.</p>
              )}
              {stats && (
                <div className="grid grid-cols-3 gap-3 pt-1">
                  <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                    <p className="text-xs text-slate-500">n</p>
                    <p className="text-lg font-bold text-slate-800">{stats.n}</p>
                  </div>
                  <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                    <p className="text-xs text-slate-500">mean</p>
                    <p className="text-lg font-bold text-slate-800">{fmt(stats.mean)}</p>
                  </div>
                  <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                    <p className="text-xs text-slate-500">SD</p>
                    <p className="text-lg font-bold text-slate-800">{fmt(stats.sd)}</p>
                  </div>
                </div>
              )}
            </div>
          </Card>
        </div>

        <div className="lg:col-span-7">
          <Card title="Result" className="bg-slate-50 h-full">
            {empty ? (
              <p className="text-sm text-slate-500">Paste at least three replicate values.</p>
            ) : (
              <div className="space-y-5">
                {/* Grubbs */}
                <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-semibold text-slate-900">Grubbs&rsquo; test</p>
                    <span className="text-xs text-slate-400">most extreme value</span>
                  </div>
                  {'error' in g ? (
                    <p className="text-sm text-amber-700">{g.error}</p>
                  ) : (
                    <>
                      <div className="flex items-baseline gap-3">
                        <p className={`text-3xl font-bold ${g.flagged ? 'text-pink-600' : 'text-violet-600'}`}>{fmt(g.value)}</p>
                        {g.flagged ? (
                          <span className="inline-flex items-center text-xs font-semibold text-pink-700 bg-pink-50 px-2 py-0.5 rounded-full">
                            <Flag className="h-3 w-3 mr-1" /> flagged
                          </span>
                        ) : (
                          <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">not flagged</span>
                        )}
                      </div>
                      <p className="text-xs font-mono text-slate-500 mt-3 bg-slate-50 p-3 rounded-xl border border-slate-100">
                        G = |{fmt(g.value)} &minus; {fmt(g.mean)}| / {fmt(g.sd)} = {fmt(g.G)} &nbsp;vs&nbsp; G<sub>crit</sub>({g.n}, {alpha}) = {fmt(g.gCrit)}
                      </p>
                      <p className="text-xs text-slate-500 mt-2">
                        {g.flagged
                          ? `G exceeds the critical value, so ${fmt(g.value)} is an outlier at ${CONF[alpha]} confidence.`
                          : 'G does not exceed the critical value: no value is flagged at this level.'}
                      </p>
                    </>
                  )}
                </div>

                {/* Dixon */}
                <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-semibold text-slate-900">Dixon&rsquo;s Q test</p>
                    <span className="text-xs text-slate-400">gap / range</span>
                  </div>
                  {!d.applicable ? (
                    <p className="text-sm text-slate-600">
                      The Q table covers {DIXON_N_MIN}&ndash;{DIXON_N_MAX} values{d.n > DIXON_N_MAX ? ` (you have ${d.n})` : ''}; use Grubbs&rsquo; test here, which has no size limit.
                    </p>
                  ) : (
                    <>
                      <table className="w-full text-sm">
                        <thead className="text-slate-500 text-xs">
                          <tr>
                            <th className="py-1 text-left font-semibold">Suspect</th>
                            <th className="py-1 text-right font-semibold">value</th>
                            <th className="py-1 text-right font-semibold">Q</th>
                            <th className="py-1 text-right font-semibold">Q<sub>crit</sub></th>
                            <th className="py-1 text-right font-semibold">flag</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {d.candidates.map(c => (
                            <tr key={c.end} className={c.flagged ? 'bg-pink-50' : ''}>
                              <td className="py-2 font-medium text-slate-700">{c.end === 'low' ? 'Lowest' : 'Highest'}</td>
                              <td className="py-2 text-right font-mono">{fmt(c.value)}</td>
                              <td className={`py-2 text-right font-mono ${c.flagged ? 'font-bold text-pink-600' : ''}`}>{fmt(c.Q)}</td>
                              <td className="py-2 text-right font-mono text-slate-500">{fmt(d.qCrit)}</td>
                              <td className="py-2 text-right">{c.flagged ? <Flag className="h-4 w-4 text-pink-600 inline" /> : <span className="text-slate-300">&mdash;</span>}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <p className="text-xs text-slate-500 mt-3">
                        Q = (gap to nearest neighbour) / (range), compared with the Rorabacher critical value at {CONF[alpha]} confidence.
                      </p>
                    </>
                  )}
                </div>
              </div>
            )}

            {stats && stats.n > 0 && (
              <div className="overflow-x-auto mt-5">
                <table className="w-full text-sm">
                  <thead className="text-slate-500 text-xs">
                    <tr>
                      <th className="py-2 text-left font-semibold">Value</th>
                      <th className="py-2 text-right font-semibold">deviation from mean</th>
                      <th className="py-2 text-right font-semibold normal-case">(x &minus; mean) / SD</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {stats.sorted.map((v, i) => {
                      const z = stats.sd > 0 ? (v - stats.mean) / stats.sd : 0;
                      const isG = !('error' in g) && v === g.value;
                      return (
                        <tr key={i} className={isG && g && !('error' in g) && g.flagged ? 'bg-pink-50' : ''}>
                          <td className="py-2 font-mono text-slate-700">{fmt(v)}</td>
                          <td className="py-2 text-right font-mono">{fmt(v - stats.mean)}</td>
                          <td className="py-2 text-right font-mono text-slate-500">{fmt(z)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      </div>

      <Card title="Notes">
        <div className="flex items-start text-xs text-slate-500 leading-relaxed">
          <Info className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0 text-slate-400" />
          <div className="space-y-2">
            <p>
              An outlier test should not be used to routinely discard data. A flag is a prompt to look for an
              assignable cause (a transcription slip, a bubble, a mis-pipette), not a licence to delete the point.
              Both tests assume the data are normally distributed, test only one value at a time, and lose their
              stated error rate when applied repeatedly to the same set.
            </p>
            <p>
              Grubbs&rsquo; critical value is computed from Student&rsquo;s t distribution, not a stored table
              (NIST/SEMATECH e-Handbook &sect;1.3.5.17; Grubbs, Technometrics 1969;11:1):
              G<sub>crit</sub> = ((n&minus;1)/&radic;n)&middot;&radic;(t&sup2; / (n&minus;2 + t&sup2;)), with t the upper
              &alpha;/(2n) quantile at n&minus;2 degrees of freedom.
            </p>
            <p>
              Dixon&rsquo;s Q critical values are from Rorabacher, Anal. Chem. 1991;63:139&ndash;146, for the
              Q<sub>10</sub> = gap/range ratio, which the table covers for {DIXON_N_MIN}&ndash;{DIXON_N_MAX} values.
              The extended subrange ratios for larger sets are not included here because their published values could
              not be confirmed against the primary source; use Grubbs&rsquo; test for more than {DIXON_N_MAX} values.
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
};

export default Outlier;
