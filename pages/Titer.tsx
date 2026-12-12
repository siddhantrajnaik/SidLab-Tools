import React, { useState } from 'react';
import { Printer, Info } from 'lucide-react';
import { PageHeader, Card, Input, Button } from '../components/UI';
import { safeNum, formatScientific } from '../utils';
import { parseColumn } from '../lib/qpcr';
import { plaqueTiter, stockTiter, virusVolumeMl, poissonFractions } from '../lib/titer';

const num = (v: string): number | '' => (v === '' ? '' : parseFloat(v));
const pct = (f: number) => `${parseFloat((100 * f).toPrecision(4))}%`;

interface Row { exp: number | ''; counts: string; }

const Titer: React.FC = () => {
  const [volume, setVolume] = useState<number | ''>(0.1);
  const [rows, setRows] = useState<Row[]>([
    { exp: 4, counts: '' },
    { exp: 5, counts: '42, 38, 47' },
    { exp: 6, counts: '5, 3, 6' },
    { exp: 7, counts: '' },
  ]);
  const [cells, setCells] = useState<number | ''>(1e6);
  const [moi, setMoi] = useState<number | ''>(0.1);
  const [titerIn, setTiterIn] = useState<number | ''>('');

  const setRow = (i: number, patch: Partial<Row>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  const results = rows.map(r => {
    const counts = parseColumn(r.counts);
    if (r.exp === '' || counts.length === 0) return null;
    return plaqueTiter({ logDilution: -safeNum(r.exp), counts, volumeMl: safeNum(volume) });
  });
  const used = results.filter((r): r is NonNullable<typeof r> => r !== null);
  const mean = stockTiter(used);

  const titer = titerIn === '' ? (mean ?? 0) : safeNum(titerIn);
  const vol = virusVolumeMl(safeNum(moi), safeNum(cells), titer);
  const fr = moi === '' || safeNum(moi) <= 0 ? null : poissonFractions(safeNum(moi));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Viral titer and MOI"
        description="Plaque-assay titer in PFU/mL and the virus volume for a chosen MOI."
        action={<Button variant="outline" onClick={() => window.print()} icon={<Printer size={16} />}>Print</Button>}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-6">
          <Card title="Plaque counts">
            <div className="space-y-4">
              <Input label="Volume plated per well" value={volume} onChange={e => setVolume(num(e.target.value))} unit="mL" />
              <div className="space-y-3">
                {rows.map((r, i) => (
                  <div key={i} className="grid grid-cols-5 gap-3 items-end">
                    <div className="col-span-2">
                      <Input label={i === 0 ? 'Dilution, 10^−n, n =' : 'n ='} value={r.exp} onChange={e => setRow(i, { exp: num(e.target.value) })} />
                    </div>
                    <label className="col-span-3 flex flex-col space-y-1.5">
                      <span className="text-sm font-medium text-slate-900">{i === 0 ? 'Plaques per well (replicates)' : 'Plaques'}</span>
                      <input value={r.counts} onChange={e => setRow(i, { counts: e.target.value })} placeholder="e.g. 42, 38, 47"
                        className="block w-full rounded-lg border border-slate-300 bg-white py-2.5 px-3 text-slate-900 focus:outline-none focus:border-pink-500 focus:ring-2 focus:ring-pink-500/20 sm:text-sm" />
                    </label>
                  </div>
                ))}
              </div>
              <div className="flex items-start text-xs text-slate-500 leading-relaxed">
                <Info className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0 text-slate-400" />
                <p>
                  Leave the plaque field blank for any dilution you do not want to use, such as wells that were
                  confluent or had too few plaques to count. The result is the mean of the titers of the rows filled in.
                </p>
              </div>
            </div>
          </Card>
        </div>

        <div className="lg:col-span-6">
          <Card title="Titer" className="bg-slate-50 h-full">
            {mean === null ? (
              <p className="text-slate-400 text-center py-12">Enter a plated volume and plaque counts for at least one dilution.</p>
            ) : (
              <div className="space-y-5">
                <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
                  <p className="text-xs font-medium text-slate-500 mb-1">Stock titer</p>
                  <p className="text-3xl font-bold text-violet-600">{formatScientific(mean, 3)} <span className="text-lg font-semibold">PFU/mL</span></p>
                </div>
                <table className="w-full text-sm">
                  <thead className="text-slate-500 text-xs">
                    <tr>
                      <th className="py-2 text-left font-semibold">Dilution</th>
                      <th className="py-2 text-right font-semibold">Mean plaques</th>
                      <th className="py-2 text-right font-semibold">PFU/mL</th>
                      <th className="py-2 text-right font-semibold">Count error</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((r, i) => results[i] && (
                      <tr key={i}>
                        <td className="py-2 font-mono">10<sup>−{r.exp}</sup></td>
                        <td className="py-2 text-right font-mono">{parseFloat(results[i]!.meanCount.toPrecision(4))} <span className="text-slate-400">({results[i]!.wells})</span></td>
                        <td className="py-2 text-right font-mono font-bold text-violet-600">{formatScientific(results[i]!.pfuPerMl, 3)}</td>
                        <td className="py-2 text-right font-mono text-slate-500">{results[i]!.relativeError === null ? 'no plaques' : `±${pct(results[i]!.relativeError!)}`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="text-xs font-mono text-slate-500">PFU/mL = plaques / (dilution × volume in mL). Count error is 1/√(total plaques), the Poisson error of the count alone.</p>
              </div>
            )}
          </Card>
        </div>
      </div>

      <Card title="Virus volume for a target MOI">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 space-y-4">
            <Input label="Cells to infect" value={cells} onChange={e => setCells(num(e.target.value))} unit="cells" />
            <Input label="Target MOI" value={moi} onChange={e => setMoi(num(e.target.value))} unit="PFU/cell" />
            <Input label="Stock titer" value={titerIn} onChange={e => setTiterIn(num(e.target.value))} unit="PFU/mL"
              placeholder={mean === null ? '' : formatScientific(mean, 3)} />
            <p className="text-xs text-slate-500">Left blank, the titer from the plaque counts above is used. Any infectious-unit titer per mL works.</p>
          </div>
          <div className="lg:col-span-7 space-y-4">
            {Number.isFinite(vol) ? (
              <>
                <div className="bg-slate-50 p-5 rounded-2xl border border-slate-100">
                  <p className="text-xs font-medium text-slate-500 mb-1">Virus stock to add</p>
                  <p className="text-3xl font-bold text-violet-600">
                    {formatScientific(vol * 1000, 3)} <span className="text-lg font-semibold">µL</span>
                    <span className="text-sm font-normal text-slate-500 ml-3">({formatScientific(vol, 3)} mL)</span>
                  </p>
                  <p className="text-xs font-mono text-slate-500 mt-2">
                    volume = MOI × cells / titer = {formatScientific(safeNum(moi), 3)} × {formatScientific(safeNum(cells), 3)} / {formatScientific(titer, 3)}
                  </p>
                </div>
                {fr && (
                  <div className="text-sm text-slate-700">
                    <p className="font-medium text-slate-900 mb-1">Poisson distribution of particles over cells at MOI {formatScientific(safeNum(moi), 3)}</p>
                    <p>No particle: {pct(fr.p0)} · at least one: {pct(fr.atLeast1)} · two or more: {pct(fr.atLeast2)}</p>
                    <p className="text-xs text-slate-500 mt-2">
                      Fraction infected = 1 − e<sup>−MOI</sup> (Ellis and Delbrück, 1939). It assumes every PFU is equally
                      able to infect every cell, so it is an upper bound for cells that are poorly permissive.
                    </p>
                  </div>
                )}
              </>
            ) : (
              <p className="text-slate-400 py-8">Enter the cell number, MOI and a titer above zero.</p>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
};

export default Titer;
