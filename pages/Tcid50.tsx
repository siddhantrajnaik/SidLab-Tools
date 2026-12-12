import React, { useMemo, useState } from 'react';
import { Printer, Info, AlertTriangle } from 'lucide-react';
import { PageHeader, Card, Input, Button } from '../components/UI';
import { safeNum, formatScientific } from '../utils';
import { parseCells } from '../lib/qpcr';
import { reedMuench, spearmanKarber, titerPerMl, PFU_PER_TCID50, DilutionRow } from '../lib/tcid50';

const num = (v: string): number | '' => (v === '' ? '' : parseFloat(v));
const EXAMPLE = '10\n10\n10\n10\n10\n6\n1';

const Tcid50: React.FC = () => {
  const [first, setFirst] = useState<number | ''>(1);
  const [factor, setFactor] = useState<number | ''>(10);
  const [wells, setWells] = useState<number | ''>(10);
  const [inoc, setInoc] = useState<number | ''>(0.1);
  const [text, setText] = useState(EXAMPLE);

  const cells = useMemo(() => parseCells(text), [text]);
  const badLine = cells.findIndex(c => c === null);
  const step = factor === '' || safeNum(factor) <= 1 ? NaN : Math.log10(safeNum(factor));
  const n = safeNum(wells);

  const rows: DilutionRow[] | null = useMemo(() => {
    if (badLine !== -1 || !Number.isFinite(step) || first === '' || cells.length < 2) return null;
    return cells.map((c, i) => ({ logDilution: -(safeNum(first) + i * step), positive: c as number, total: n }));
  }, [cells, badLine, step, first, n]);

  const rm = rows ? reedMuench(rows) : null;
  const sk = rows ? spearmanKarber(rows) : null;
  const v = safeNum(inoc);
  const rmTiter = rm ? titerPerMl(rm.logEndpoint, v) : NaN;
  const skTiter = sk ? titerPerMl(sk.logEndpoint, v) : NaN;
  const invalidCounts = rows ? !Number.isInteger(n) || rows.some(r => !Number.isInteger(r.positive) || r.positive < 0 || r.positive > r.total) : false;

  return (
    <div className="space-y-6">
      <PageHeader
        title="TCID50 titration"
        description="50% endpoint titer by the Reed-Muench and Spearman-Kärber methods."
        action={<Button variant="outline" onClick={() => window.print()} icon={<Printer size={16} />}>Print</Button>}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-4">
          <Card title="Dilution series">
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <Input label="First dilution, 10^−n, n =" value={first} onChange={e => setFirst(num(e.target.value))} />
                <Input label="Dilution factor" value={factor} onChange={e => setFactor(num(e.target.value))} />
                <Input label="Wells per dilution" value={wells} onChange={e => setWells(num(e.target.value))} />
                <Input label="Inoculum per well" value={inoc} onChange={e => setInoc(num(e.target.value))} unit="mL" />
              </div>
              <label className="block">
                <span className="text-sm font-medium text-slate-900">Positive wells, most concentrated first</span>
                <textarea value={text} onChange={e => setText(e.target.value)} rows={9} spellCheck={false}
                  className="mt-2 block w-full rounded-lg border border-slate-300 bg-white py-3 px-4 font-mono text-sm focus:outline-none focus:border-pink-500 focus:ring-2 focus:ring-pink-500/20" />
              </label>
              <p className="text-xs text-slate-500">One count per line. The example is the 10-animal series from Ramakrishnan (2016).</p>
              {badLine !== -1 && <p className="text-xs text-amber-700">Line {badLine + 1} is not a number.</p>}
              {invalidCounts && <p className="text-xs text-amber-700">The wells per dilution and every count must be whole numbers, with each count between 0 and the wells per dilution.</p>}
            </div>
          </Card>
        </div>

        <div className="lg:col-span-8">
          <Card title="Endpoint" className="bg-slate-50 h-full">
            {rows && !invalidCounts && n > 0 && v > 0 ? (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
                    <p className="text-xs font-medium text-slate-500 mb-1">Reed-Muench</p>
                    {rm ? (
                      <>
                        <p className="text-3xl font-bold text-violet-600">{formatScientific(rmTiter, 3)}</p>
                        <p className="text-xs text-slate-500 mt-1">TCID50/mL · endpoint 10<sup>{parseFloat(rm.logEndpoint.toFixed(3))}</sup></p>
                      </>
                    ) : <p className="text-sm text-amber-700">No two neighbouring dilutions bracket 50%.</p>}
                  </div>
                  <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
                    <p className="text-xs font-medium text-slate-500 mb-1">Spearman-Kärber</p>
                    {sk ? (
                      <>
                        <p className="text-3xl font-bold text-violet-600">{formatScientific(skTiter, 3)}</p>
                        <p className="text-xs text-slate-500 mt-1">TCID50/mL · endpoint 10<sup>{parseFloat(sk.logEndpoint.toFixed(3))}</sup></p>
                      </>
                    ) : <p className="text-sm text-amber-700">Needs at least two dilutions with the same step.</p>}
                  </div>
                </div>

                {sk && !sk.bracketed && (
                  <div className="flex items-start p-4 rounded-xl bg-amber-50 text-amber-800 text-sm border border-amber-100">
                    <AlertTriangle className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0" />
                    Spearman-Kärber assumes every well is positive at the first dilution and none at the last. This
                    series does not reach both, so that estimate is biased toward the edge of the series.
                  </div>
                )}

                {rm && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="text-slate-500 text-xs">
                        <tr>
                          <th className="py-2 text-left font-semibold">Dilution</th>
                          <th className="py-2 text-right font-semibold">Positive</th>
                          <th className="py-2 text-right font-semibold">Cum. positive</th>
                          <th className="py-2 text-right font-semibold">Cum. negative</th>
                          <th className="py-2 text-right font-semibold">% positive</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {rm.rows.map((r, i) => (
                          <tr key={i} className={r.percent === rm.above || r.percent === rm.below ? 'bg-violet-50' : ''}>
                            <td className="py-2 font-mono">10<sup>{parseFloat(r.logDilution.toFixed(3))}</sup></td>
                            <td className="py-2 text-right font-mono">{r.positive}/{r.total}</td>
                            <td className="py-2 text-right font-mono">{r.cumPositive}</td>
                            <td className="py-2 text-right font-mono">{r.cumNegative}</td>
                            <td className="py-2 text-right font-mono">{parseFloat(r.percent.toPrecision(4))}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="text-xs font-mono text-slate-500 space-y-1">
                  {rm && <p>Reed-Muench: distance = ({parseFloat(rm.above.toPrecision(4))} − 50) / ({parseFloat(rm.above.toPrecision(4))} − {parseFloat(rm.below.toPrecision(4))}) = {parseFloat(rm.proportionateDistance.toPrecision(4))}; log10 endpoint = log10(dilution at or above 50%) − distance × log10(factor).</p>}
                  {sk && <p>Spearman-Kärber: log10 endpoint = −[x0 − d/2 + d·Σp] = −[{parseFloat((-safeNum(rows[0].logDilution)).toPrecision(4))} − {parseFloat((sk.step / 2).toPrecision(4))} + {parseFloat(sk.step.toPrecision(4))} × {parseFloat(sk.sumProportions.toPrecision(4))}], with x0 = −log10 of the first dilution, d = log10 of the dilution factor, p = fraction positive at each dilution.</p>}
                  <p>TCID50/mL = 10<sup>−endpoint</sup> / inoculum volume in mL.</p>
                </div>

                {sk && (
                  <div className="flex items-start text-xs text-slate-500 leading-relaxed">
                    <Info className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0 text-slate-400" />
                    <p>
                      PFU and TCID50 are different assays, and the ratio depends on how the TCID50 was obtained.
                      Wulff et al. (2012) give {parseFloat(PFU_PER_TCID50.poisson.toPrecision(2))} (ln 2, Poisson, TCID50 from a curve fit) and{' '}
                      {parseFloat(PFU_PER_TCID50.spearmanKarber.toPrecision(2))} (e<sup>−γ</sup>, for the Spearman-Kärber estimate). On the
                      Spearman-Kärber titer above that is {formatScientific(skTiter * PFU_PER_TCID50.spearmanKarber, 3)} PFU/mL
                      (or {formatScientific(skTiter * PFU_PER_TCID50.poisson, 3)} with ln 2). Measure PFU by plaque assay when you need it.
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-slate-400 text-center py-16">
                Enter the first dilution, a factor above 1, wells per dilution, inoculum volume and at least two counts.
              </p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Tcid50;
