import React, { useState } from 'react';
import { Printer, Info, FlaskConical } from 'lucide-react';
import { PageHeader, Card, Input, Button, Select } from '../components/UI';
import { formatScientific } from '../utils';
import {
  LIPO3000_VESSELS, transfectionPlan, P3000_UL_PER_UG_DNA,
} from '../lib/transfection';

const num = (v: string): number | '' => (v === '' ? '' : parseFloat(v));

// Format a volume in µL, dropping to a fixed number of significant figures for small values.
const ul = (n: number): string => `${formatScientific(n, 2)} µL`;
const ug = (n: number): string => `${formatScientific(n, 2)} µg`;
// Growth medium is published in mL; show µL below 1 mL so a 96-well plate reads sensibly.
const vol = (ml: number): string => (ml < 1 ? `${formatScientific(ml * 1000, 2)} µL` : `${formatScientific(ml, 2)} mL`);

const rangeUg = (r: [number, number]): string => (r[0] === r[1] ? ug(r[0]) : `${formatScientific(r[0], 2)}–${ug(r[1])}`);
const rangeUl = (r: [number, number]): string => (r[0] === r[1] ? ul(r[0]) : `${formatScientific(r[0], 2)}–${ul(r[1])}`);

const Transfection: React.FC = () => {
  const [vesselId, setVesselId] = useState('well24');
  const [wells, setWells] = useState<number | ''>(24);
  const [overage, setOverage] = useState<number | ''>(10);

  const plan = transfectionPlan({
    vesselId,
    wells: wells === '' ? 0 : wells,
    overagePercent: overage === '' ? 0 : overage,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Transfection set-up"
        description="Scales Thermo Fisher's published Lipofectamine 3000 per-well reagent table to a whole plate."
        action={<Button variant="outline" onClick={() => window.print()} icon={<Printer size={16} />}>Print</Button>}
      />

      <div className="flex items-start text-sm text-slate-600 leading-relaxed bg-sky-50 border border-sky-100 rounded-xl p-4">
        <Info className="h-5 w-5 mr-3 mt-0.5 flex-shrink-0 text-sky-500" />
        <p>
          This reproduces one named protocol: Thermo Fisher's <span className="font-medium">Lipofectamine 3000</span> reagent
          table. It is not a general transfection formula and does not apply to other reagents. Amounts are the
          manufacturer's fixed per-well values, multiplied by your well count and overage — nothing is otherwise computed.
          Lipofectamine 3000 is dose-optimised, so a low and a high volume are both shown; test both for a new cell type.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-4">
          <Card title="Plate">
            <div className="space-y-4">
              <Select label="Vessel" value={vesselId} onChange={e => setVesselId(e.target.value)}>
                {LIPO3000_VESSELS.map(v => (
                  <option key={v.id} value={v.id}>{v.name}</option>
                ))}
              </Select>
              <div className="grid grid-cols-2 gap-4">
                <Input label="Number of wells" value={wells} onChange={e => setWells(num(e.target.value))} />
                <Input label="Overage" value={overage} onChange={e => setOverage(num(e.target.value))} unit="%" />
              </div>
              <div className="flex items-start text-xs text-slate-500 leading-relaxed">
                <FlaskConical className="h-4 w-4 mr-2 mt-0.5 flex-shrink-0 text-slate-400" />
                <p>
                  P3000 reagent is {P3000_UL_PER_UG_DNA} µL per µg DNA. The DNA-lipid complex is made 1:1 from the
                  two Opti-MEM tubes (diluted DNA + diluted Lipofectamine) and added directly to cells plated at
                  70–90% confluence; complexes do not need to be removed afterwards.
                </p>
              </div>
            </div>
          </Card>
        </div>

        <div className="lg:col-span-8">
          {plan && (
            <Card title={`${plan.vessel.name} — ${plan.wells} ${plan.wells === 1 ? 'well' : 'wells'}`} className="bg-slate-50 h-full">
              <div className="space-y-5">
                <p className="text-sm text-slate-600">
                  Make up enough for{' '}
                  <span className="font-semibold text-slate-900">{formatScientific(plan.reactions, 2)}</span> reactions
                  {plan.overagePercent > 0 && <> ({plan.wells} wells + {plan.overagePercent}% overage)</>}.
                </p>

                <div className="overflow-x-auto bg-white rounded-2xl border border-slate-100 shadow-sm">
                  <table className="w-full text-sm">
                    <thead className="text-slate-500 text-xs border-b border-slate-100">
                      <tr>
                        <th className="py-3 px-4 text-left font-semibold">Component</th>
                        <th className="py-3 px-4 text-right font-semibold">Per well</th>
                        <th className="py-3 px-4 text-right font-semibold">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      <tr>
                        <td className="py-3 px-4 text-slate-700">Opti-MEM to dilute DNA</td>
                        <td className="py-3 px-4 text-right font-mono">{ul(plan.optiMemDnaUlPerWell)}</td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-emerald-600">{ul(plan.optiMemDnaUlTotal)}</td>
                      </tr>
                      <tr>
                        <td className="py-3 px-4 text-slate-700">DNA</td>
                        <td className="py-3 px-4 text-right font-mono">{rangeUg(plan.dnaUgPerWell)}</td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-emerald-600">{rangeUg(plan.dnaUgTotal)}</td>
                      </tr>
                      <tr>
                        <td className="py-3 px-4 text-slate-700">P3000 reagent</td>
                        <td className="py-3 px-4 text-right font-mono">{rangeUl(plan.p3000UlPerWell)}</td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-emerald-600">{rangeUl(plan.p3000UlTotal)}</td>
                      </tr>
                      <tr>
                        <td className="py-3 px-4 text-slate-700">Opti-MEM to dilute Lipofectamine</td>
                        <td className="py-3 px-4 text-right font-mono">{ul(plan.optiMemLipoUlPerWell)}</td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-emerald-600">{ul(plan.optiMemLipoUlTotal)}</td>
                      </tr>
                      <tr>
                        <td className="py-3 px-4 text-slate-700">Lipofectamine 3000 — low dose</td>
                        <td className="py-3 px-4 text-right font-mono">{ul(plan.lipoLowUlPerWell)}</td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-violet-600">{ul(plan.lipoLowUlTotal)}</td>
                      </tr>
                      <tr>
                        <td className="py-3 px-4 text-slate-700">Lipofectamine 3000 — high dose</td>
                        <td className="py-3 px-4 text-right font-mono">{ul(plan.lipoHighUlPerWell)}</td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-violet-600">{ul(plan.lipoHighUlTotal)}</td>
                      </tr>
                      <tr>
                        <td className="py-3 px-4 text-slate-700">Growth medium</td>
                        <td className="py-3 px-4 text-right font-mono">{vol(plan.growthMediumMlPerWell)}</td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-slate-700">{vol(plan.growthMediumMlTotal)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <p className="text-xs text-slate-500 leading-relaxed">
                  Source:{' '}
                  {plan.vessel.coreProtocol ? (
                    <>Lipofectamine 3000 Reagent Protocol, Thermo Fisher Scientific, Pub. no. MAN0009872 Rev C.0
                    (10 Feb 2016).</>
                  ) : (
                    <>"Scaling Up or Down Lipofectamine 3000 Reagent Transfections", Thermo Fisher Scientific
                    (relative factor {formatScientific(plan.vessel.factor, 2)} vs. 24-well). Agrees with protocol
                    MAN0009872 for the formats they share.</>
                  )}
                </p>
              </div>
            </Card>
          )}
        </div>
      </div>

      <Card title="Published per-well amounts (reference)">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-slate-500 text-xs border-b border-slate-200">
              <tr>
                <th className="py-2 px-3 text-left font-semibold">Vessel</th>
                <th className="py-2 px-3 text-right font-semibold">DNA</th>
                <th className="py-2 px-3 text-right font-semibold">P3000</th>
                <th className="py-2 px-3 text-right font-semibold">Opti-MEM / tube</th>
                <th className="py-2 px-3 text-right font-semibold">Lipofectamine (low, high)</th>
                <th className="py-2 px-3 text-right font-semibold">Growth medium</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {LIPO3000_VESSELS.map(v => (
                <tr key={v.id} className={v.id === vesselId ? 'bg-violet-50' : ''}>
                  <td className="py-2 px-3 font-medium text-slate-700">
                    {v.name}
                    {!v.coreProtocol && <span className="text-slate-400 font-normal"> *</span>}
                  </td>
                  <td className="py-2 px-3 text-right font-mono">{rangeUg(v.dnaUg)}</td>
                  <td className="py-2 px-3 text-right font-mono">{rangeUl(v.p3000Ul)}</td>
                  <td className="py-2 px-3 text-right font-mono">{ul(v.optiMemPerSideUl)}</td>
                  <td className="py-2 px-3 text-right font-mono">{formatScientific(v.lipoLowUl, 2)}, {ul(v.lipoHighUl)}</td>
                  <td className="py-2 px-3 text-right font-mono">{vol(v.growthMediumMl)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs text-slate-500 mt-3 leading-relaxed">
            96/24/6-well are from the Lipofectamine 3000 Reagent Protocol (MAN0009872). Rows marked * come from
            Thermo Fisher's scaling table, which matches the protocol for the shared formats. DNA ranges for the larger
            vessels are published as ranges and are shown as published.
          </p>
        </div>
      </Card>
    </div>
  );
};

export default Transfection;
