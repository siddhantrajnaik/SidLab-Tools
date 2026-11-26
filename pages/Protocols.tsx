import React, { useState } from 'react';
import { ChevronRight, Printer, FlaskConical, TestTubes } from 'lucide-react';
import { PageHeader, Card, Input, Button } from '../components/UI';
import { Protocol } from '../types';

// Two recipes whose volumes scale with the inputs below.
const PROTOCOLS: Protocol[] = [
  {
    id: 'pcr-mastermix',
    title: 'PCR master mix',
    category: 'Molecular Biology',
    variables: [
      { id: 'samples', label: 'Number of samples', defaultValue: 10, unit: 'tubes' },
      { id: 'vol', label: 'Reaction volume', defaultValue: 25, unit: 'μL' }
    ],
    steps: (vars) => {
      // Base recipe is defined per 25 µL reaction and scaled to the chosen reaction volume.
      // Template is 1 µL per 25 µL, so the master mix fills the rest.
      const scale = (vars.vol || 0) / 25;
      const rxns = (vars.samples || 0) * 1.1; // 10% pipetting overage
      const perTube = vars.vol - 1 * scale;
      const amount = (perRxn25: number) => (perRxn25 * scale * rxns).toFixed(1);
      return [
        { id: 'h1', text: 'Preparation', isHeader: true },
        { id: 's1', text: `Thaw reagents on ice. You are preparing ${vars.samples} × ${vars.vol} μL reactions (plus 10% overage).` },
        { id: 's2', text: `Label a 1.5mL tube as "Master Mix".` },
        { id: 'h2', text: 'Master mix components (per reaction × count)', isHeader: true },
        // 18.375 + 2.5 + 0.5 + 1.25 + 1.25 + 0.125 = 24 µL of mix + 1 µL template = 25 µL reaction.
        // Stocks implied by these volumes: 0.5/25 of 10 mM dNTPs = 200 µM each (NEB M0273);
        // 1.25/25 of 10 µM primer = 0.5 µM, above NEB M0273's suggested 0.2 µM (range 0.05–1 µM);
        // 0.125 µL of 5 U/µL Taq = 0.625 U per 25 µL, as in NEB M0273.
        { id: 's3', text: `Water: ${amount(18.375)} μL` },
        { id: 's4', text: `10x Buffer (1x final): ${amount(2.5)} μL` },
        { id: 's5', text: `dNTPs (10 mM each stock, 200 μM each final): ${amount(0.5)} μL` },
        { id: 's6', text: `Fwd Primer (10 μM stock, 0.5 μM final): ${amount(1.25)} μL` },
        { id: 's7', text: `Rev Primer (10 μM stock, 0.5 μM final): ${amount(1.25)} μL` },
        { id: 's8', text: `Taq Polymerase (5 U/μL): ${amount(0.125)} μL` },
        { id: 's9', text: `Aliquot ${perTube.toFixed(1)} μL of Master Mix into PCR tubes.` },
        { id: 's10', text: `Add ${(1 * scale).toFixed(1)} μL of Template DNA to each tube.` },
      ];
    }
  },
  {
    id: 'western-lysis',
    title: 'Western blot lysis buffer',
    category: 'Protein',
    variables: [
      { id: 'bufferVol', label: 'Total buffer volume', defaultValue: 10, unit: 'mL' }
    ],
    steps: (vars) => [
      { id: 'h1', text: 'RIPA buffer additives', isHeader: true },
      { id: 's1', text: `Prepare ${vars.bufferVol} mL of cold RIPA buffer.` },
      { id: 's2', text: `Add ${(vars.bufferVol * 10).toFixed(1)} μL of PMSF (100x stock).` },
      { id: 's3', text: `Add ${(vars.bufferVol * 10).toFixed(1)} μL of Protease Inhibitor Cocktail (100x stock).` },
      { id: 's4', text: `Add ${(vars.bufferVol * 10).toFixed(1)} μL of Sodium Orthovanadate (100x stock).` },
      { id: 's5', text: `Keep on ice at all times.` },
    ]
  }
];

const Protocols: React.FC = () => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // '' is kept as the empty state so a cleared field stays cleared instead of becoming 0.
  const [variables, setVariables] = useState<Record<string, number | ''>>({});

  const activeProtocol = PROTOCOLS.find(p => p.id === selectedId);

  const handleSelect = (p: Protocol) => {
    // Initialize default variables
    const defaults: Record<string, number> = {};
    p.variables.forEach(v => defaults[v.id] = v.defaultValue);
    setVariables(defaults);
    setSelectedId(p.id);
  };

  const handleVarChange = (id: string, val: string) => {
    setVariables(prev => ({
      ...prev,
      [id]: val === '' ? '' : parseFloat(val)
    }));
  };

  if (activeProtocol) {
    const numeric: Record<string, number> = {};
    const complete = activeProtocol.variables.every(v => {
      const x = variables[v.id];
      if (x === '' || x === undefined || !Number.isFinite(x) || x <= 0) return false;
      numeric[v.id] = x;
      return true;
    });
    const steps = complete ? activeProtocol.steps(numeric) : [];
    return (
      <div className="space-y-6">
        <PageHeader 
          title={activeProtocol.title} 
          description={activeProtocol.category}
          action={
            <div className="flex space-x-2">
               <Button variant="secondary" onClick={() => setSelectedId(null)} className="print:hidden">Back</Button>
               <Button variant="primary" onClick={() => window.print()} icon={<Printer size={16} />}>Print</Button>
            </div>
          }
        />
        
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <div className="lg:col-span-1 print:hidden">
            <Card title="Variables">
               <div className="space-y-4">
                 {activeProtocol.variables.map(v => (
                   <Input 
                     key={v.id}
                     label={v.label}
                     value={variables[v.id]}
                     onChange={(e) => handleVarChange(v.id, e.target.value)}
                     unit={v.unit}
                   />
                 ))}
               </div>
            </Card>
          </div>

          <div className="lg:col-span-3">
             <Card className="min-h-[500px] print:shadow-none print:border-none">
                <div className="space-y-6">
                  {!complete && (
                    <p className="text-slate-500">Enter a value above zero for every variable to see the recipe.</p>
                  )}
                  {steps.map((step) => {
                    if (step.isHeader) {
                      return (
                        <h3 key={step.id} className="text-lg font-bold text-slate-900 border-b border-slate-200 pb-2 mt-6 first:mt-0">
                          {step.text}
                        </h3>
                      );
                    }
                    return (
                      <div key={step.id} className="flex items-start">
                        <div className="flex-shrink-0 h-6 w-6 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center text-sm font-medium mt-0.5 print:border print:border-slate-300 print:bg-white print:text-black">
                           <div className="w-2 h-2 bg-current rounded-full" />
                        </div>
                        <p className="ml-4 text-slate-700 leading-relaxed print:text-black">{step.text}</p>
                      </div>
                    );
                  })}
                </div>
                
                <div className="mt-12 pt-6 border-t border-dashed border-slate-300 hidden print:block">
                  <div className="flex justify-between text-sm text-slate-500">
                    <span>Sidlab Tools</span>
                    <span>{new Date().toLocaleDateString()}</span>
                  </div>
                </div>
             </Card>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Protocols" description="Two bench recipes that scale to your sample count and volume." />
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {PROTOCOLS.map(p => (
          <button 
            key={p.id} 
            onClick={() => handleSelect(p)}
            className="text-left h-full"
          >
            <Card className="h-full hover:border-indigo-500 transition-colors group relative">
               <div className="flex items-center space-x-3 mb-3">
                  <div className={`p-2 rounded-lg ${p.category === 'Protein' ? 'bg-orange-100 text-orange-600' : 'bg-blue-100 text-blue-600'}`}>
                    {p.category === 'Protein' ? <FlaskConical size={20} /> : <TestTubes size={20} />}
                  </div>
                  <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">{p.category}</span>
               </div>
               <h3 className="text-lg font-semibold text-slate-900 mb-2 group-hover:text-indigo-600 transition-colors">{p.title}</h3>
               <div className="absolute bottom-6 right-6 opacity-0 group-hover:opacity-100 transition-opacity">
                  <ChevronRight className="text-indigo-500" />
               </div>
            </Card>
          </button>
        ))}
      </div>
    </div>
  );
};

export default Protocols;