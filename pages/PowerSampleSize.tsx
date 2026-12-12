import React, { useState } from 'react';
import { Printer, AlertTriangle, Info } from 'lucide-react';
import { PageHeader, Card, Input, Select, Button } from '../components/UI';
import { safeNum } from '../utils';
import { sampleSize, powerExact, powerNormal, cohenD, Design, Tails } from '../lib/power';

const num = (v: string): number | '' => (v === '' ? '' : parseFloat(v));

const PowerSampleSize: React.FC = () => {
  const [solve, setSolve] = useState<'n' | 'power'>('n');
  const [design, setDesign] = useState<Design>('two-sample');
  const [tails, setTails] = useState<Tails>('two-sided');
  const [diff, setDiff] = useState<number | ''>(5);
  const [sd, setSd] = useState<number | ''>(10);
  const [alpha, setAlpha] = useState<number | ''>(0.05);
  const [power, setPower] = useState<number | ''>(0.8);
  const [n, setN] = useState<number | ''>(30);

  const d = cohenD(safeNum(diff), safeNum(sd));
  const ready = diff !== '' && sd !== '' && alpha !== '' && isFinite(d) && d !== 0;
  const perGroup = design === 'two-sample' ? 'per group' : 'pairs';

  const sizeRes = solve === 'n' && ready && power !== '' ? sampleSize(design, d, safeNum(alpha), safeNum(power), tails) : null;
  const nInt = Math.round(safeNum(n));
  const nOk = n !== '' && nInt >= 2 && nInt === safeNum(n);
  const powRes = solve === 'power' && ready && nOk
    ? { exact: powerExact(design, nInt, Math.abs(d), safeNum(alpha), tails), normal: powerNormal(design, nInt, Math.abs(d), safeNum(alpha), tails) }
    : null;
  const pct = (p: number) => `${(p * 100).toFixed(1)}%`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sample size and power"
        description="Replicates per group for a t-test, or the power of a design you already have."
        action={<Button variant="outline" onClick={() => window.print()} icon={<Printer size={16} />}>Print</Button>}
      />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5">
          <Card title="Design">
            <div className="space-y-4">
              <div className="flex bg-slate-100 p-1 rounded-xl">
                {([['n', 'Find sample size'], ['power', 'Find power']] as const).map(([k, label]) => (
                  <button key={k} onClick={() => setSolve(k)}
                    className={`flex-1 py-2 text-sm font-bold rounded-lg transition-all ${solve === k ? 'bg-white shadow-sm text-violet-600' : 'text-slate-500'}`}>
                    {label}
                  </button>
                ))}
              </div>
              <Select label="Comparison" value={design} onChange={e => setDesign(e.target.value as Design)}>
                <option value="two-sample">Two independent groups, equal size</option>
                <option value="paired">Paired, or one group against a fixed value</option>
              </Select>
              <Select label="Test" value={tails} onChange={e => setTails(e.target.value as Tails)}>
                <option value="two-sided">Two-sided</option>
                <option value="one-sided">One-sided</option>
              </Select>
              <div className="grid grid-cols-2 gap-4">
                <Input label={design === 'paired' ? 'Mean difference to detect' : 'Difference in means'} value={diff} onChange={e => setDiff(num(e.target.value))} />
                <Input label={design === 'paired' ? 'SD of the differences' : 'Standard deviation'} value={sd} onChange={e => setSd(num(e.target.value))} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Input label="Significance level (α)" value={alpha} onChange={e => setAlpha(num(e.target.value))} min={0} max={1} />
                {solve === 'n'
                  ? <Input label="Power (1 − β)" value={power} onChange={e => setPower(num(e.target.value))} min={0} max={1} />
                  : <Input label={design === 'paired' ? 'Pairs' : 'Per group'} value={n} onChange={e => setN(num(e.target.value))} />}
              </div>
              <div className="flex items-start text-xs text-slate-500 leading-relaxed">
                <Info className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0 text-slate-400" />
                <p>
                  Use a standard deviation from your own pilot data or earlier work; the result is only as good as that
                  estimate. The test assumes roughly normal data with equal variance in both groups.
                </p>
              </div>
            </div>
          </Card>
        </div>

        <div className="lg:col-span-7">
          <Card title={solve === 'n' ? 'Sample size' : 'Power'} className="bg-slate-50 h-full">
            {!ready || (solve === 'n' && power === '') || (solve === 'power' && !nOk) ? (
              <p className="text-sm text-slate-500">
                {solve === 'power' && ready && !nOk ? 'Enter a whole number of at least 2.' : 'Enter a non-zero difference, a standard deviation, α and ' + (solve === 'n' ? 'power.' : 'a sample size.')}
              </p>
            ) : sizeRes && 'error' in sizeRes ? (
              <div className="flex items-start p-4 rounded-xl bg-amber-50 text-amber-800 text-sm border border-amber-100">
                <AlertTriangle className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0" /> {sizeRes.error}
              </div>
            ) : sizeRes ? (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
                    <p className="text-xs font-medium text-slate-500 mb-1">Exact (noncentral t)</p>
                    <p className="text-3xl font-bold text-violet-600">{sizeRes.nExact}</p>
                    <p className="text-xs text-slate-500 mt-1">{perGroup}; power {pct(sizeRes.powerAtExact)}</p>
                  </div>
                  <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
                    <p className="text-xs font-medium text-slate-500 mb-1">Normal approximation</p>
                    <p className="text-3xl font-bold text-slate-800">{sizeRes.nNormal}</p>
                    <p className="text-xs text-slate-500 mt-1">{perGroup}; exact power there is {pct(sizeRes.powerAtNormal)}</p>
                  </div>
                </div>
                {design === 'two-sample' && <p className="text-sm text-slate-600">Total animals or samples: {2 * sizeRes.nExact}.</p>}
                <div className="text-xs font-mono text-slate-500 bg-white p-4 rounded-xl border border-slate-100 space-y-1">
                  <p>d = {safeNum(diff)} / {safeNum(sd)} = {d.toPrecision(3)}</p>
                  <p>n = {design === 'two-sample' ? '2 ' : ''}(z<sub>{tails === 'two-sided' ? '1−α/2' : '1−α'}</sub> + z<sub>1−β</sub>)² / d² = {sizeRes.nNormalRaw.toFixed(2)}, rounded up</p>
                  <p>exact: smallest n with P(T′ &gt; t<sub>crit</sub>) ≥ {safeNum(power)}, df = {design === 'two-sample' ? '2n − 2' : 'n − 1'}, δ = d√({design === 'two-sample' ? 'n/2' : 'n'})</p>
                </div>
                <p className="text-xs text-slate-500">Use the exact value. The normal approximation is the textbook formula and is usually one or two lower.</p>
              </div>
            ) : powRes ? (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
                    <p className="text-xs font-medium text-slate-500 mb-1">Exact (noncentral t)</p>
                    <p className="text-3xl font-bold text-violet-600">{pct(powRes.exact)}</p>
                  </div>
                  <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
                    <p className="text-xs font-medium text-slate-500 mb-1">Normal approximation</p>
                    <p className="text-3xl font-bold text-slate-800">{pct(powRes.normal)}</p>
                  </div>
                </div>
                <p className="text-xs font-mono text-slate-500 bg-white p-4 rounded-xl border border-slate-100">
                  d = {safeNum(diff)} / {safeNum(sd)} = {d.toPrecision(3)}; n = {nInt} {perGroup}; df = {design === 'two-sample' ? 2 * nInt - 2 : nInt - 1}
                </p>
              </div>
            ) : null}
          </Card>
        </div>
      </div>
      <Card title="Sources">
        <p className="text-xs text-slate-500 leading-relaxed">
          Cohen J (1988) Statistical Power Analysis for the Behavioral Sciences, 2nd ed., chapter 2 (Cohen's d; 64 per group
          at d = 0.5 and 26 at d = 0.8, α = 0.05 two-sided, power 0.80). Rosner B, Fundamentals of Biostatistics, sample-size
          formulas for the t-test. The exact method integrates the noncentral t distribution and agrees with statsmodels
          and scipy.
        </p>
      </Card>
    </div>
  );
};

export default PowerSampleSize;
