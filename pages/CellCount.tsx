import React, { useState } from 'react';
import { RefreshCw, Printer } from 'lucide-react';
import { PageHeader, Card, Input, Button } from '../components/UI';
import { safeNum, formatScientific } from '../utils';
import { cellsPerMl, viability as viabilityPercent, HEMOCYTOMETER_FACTOR } from '../lib/labmath';

interface CellState {
  liveCount: number | '';
  deadCount: number | '';
  squaresCounted: number;
  dilutionFactor: number;
  totalVolume: number | ''; // in mL
}

const CellCount: React.FC = () => {
  const [state, setState] = useState<CellState>({
    liveCount: '',
    deadCount: '',
    squaresCounted: 4,
    dilutionFactor: 2, // Default 1:1 mixture with Trypan Blue
    totalVolume: '',
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setState(prev => ({
      ...prev,
      [e.target.name]: e.target.value === '' ? '' : parseFloat(e.target.value)
    }));
  };

  const handleReset = () => {
    setState({
      liveCount: '',
      deadCount: '',
      squaresCounted: 4,
      dilutionFactor: 2,
      totalVolume: '',
    });
  };

  // --- Calculations ---
  
  const live = safeNum(state.liveCount);
  const dead = safeNum(state.deadCount);
  const squares = safeNum(state.squaresCounted);
  const df = safeNum(state.dilutionFactor);
  const vol = safeNum(state.totalVolume);

  // Validation
  const isValid = squares > 0 && live >= 0 && dead >= 0 && df > 0;

  // Formula: (Cells / Squares) * Dilution * 10,000
  // 10,000 comes from 1/(10^-4 mL)
  const liveConc = isValid ? cellsPerMl(live, squares, df) : 0;
  const deadConc = isValid ? cellsPerMl(dead, squares, df) : 0;
  const totalConc = liveConc + deadConc;

  const totalCells = totalConc * vol; // Total yield if volume provided
  
  const viability = viabilityPercent(live, dead);

  return (
    <div className="space-y-6">
      <PageHeader 
        title="Hemocytometer counter" 
        description="Cell concentration, viability and yield from Neubauer chamber counts."
        action={
             <Button variant="outline" onClick={() => window.print()} icon={<Printer size={16} />}>Print</Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Input Column */}
        <div className="lg:col-span-5 space-y-6">
          <Card title="Counts and chamber" action={
             <Button variant="ghost" size="sm" onClick={handleReset} className="text-slate-500">
               <RefreshCw size={16} className="mr-2"/> Reset
             </Button>
          }>
             <div className="space-y-6">
                
                {/* Section 1: Raw Counts */}
                <div className="bg-slate-50 p-5 rounded-2xl border border-slate-100">
                    <h4 className="font-semibold text-slate-800 text-sm mb-4">Raw counts</h4>
                    <div className="grid grid-cols-2 gap-4">
                        <Input 
                            label="Live cells" 
                            name="liveCount" 
                            value={state.liveCount} 
                            onChange={handleChange} 
                            placeholder="Counted"
                        />
                        <Input 
                            label="Dead cells (optional)" 
                            name="deadCount" 
                            value={state.deadCount} 
                            onChange={handleChange} 
                            placeholder="Blue stained"
                        />
                    </div>
                </div>

                {/* Section 2: Settings */}
                <div className="bg-slate-50 p-5 rounded-2xl border border-slate-100">
                    <h4 className="font-semibold text-slate-800 text-sm mb-4">Chamber</h4>
                    <div className="grid grid-cols-2 gap-4">
                        <Input 
                            label="Large squares counted" 
                            name="squaresCounted" 
                            value={state.squaresCounted} 
                            onChange={handleChange} 
                            placeholder="Standard: 4"
                        />
                        <Input 
                            label="Dilution factor" 
                            name="dilutionFactor" 
                            value={state.dilutionFactor} 
                            onChange={handleChange} 
                            placeholder="e.g. 2 for 1:1"
                        />
                    </div>
                    <p className="text-xs text-slate-400 mt-3 leading-relaxed">
                       * Standard Neubauer volume is 0.1 µL (10⁻⁴ mL) per large square.
                       <br/>
                       * Dilution Factor 2 means 1 part cells + 1 part dye.
                    </p>
                </div>

                {/* Section 3: Yield */}
                <div className="pt-2">
                     <Input 
                        label="Total suspension volume (mL)" 
                        name="totalVolume"
                        value={state.totalVolume}
                        onChange={handleChange}
                        placeholder="Optional, for yield"
                        rightElement={<span className="text-xs font-bold text-slate-500">mL</span>}
                    />
                </div>
             </div>
          </Card>
        </div>

        {/* Results Column */}
        <div className="lg:col-span-7">
           <Card title="Results" className="h-full">
              {isValid && live > 0 ? (
                  <div className="space-y-8">
                      
                      {/* Primary Metrics */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                          {/* Live Concentration */}
                          <div className="bg-white p-6 rounded-2xl border border-slate-200">
                              <p className="text-sm font-semibold text-lime-700 mb-2">Live concentration</p>
                              <div className="flex items-baseline">
                                  <span className="text-4xl font-bold text-slate-900 mr-2">{formatScientific(liveConc)}</span>
                              </div>
                              <span className="text-slate-500 font-medium">cells / mL</span>
                          </div>

                          {/* Viability — only when a dead count was entered; a blank is not zero dead cells */}
                          {state.deadCount !== '' ? (
                            <div className="bg-white p-6 rounded-2xl border border-slate-200 flex flex-col justify-center">
                                <p className="text-sm font-semibold text-slate-500 mb-2">Viability</p>
                                <div className="flex items-baseline">
                                    <span className={`text-4xl font-bold ${viability > 90 ? "text-emerald-600" : "text-slate-900"}`}>{viability.toFixed(1)}</span>
                                    <span className="text-xl font-bold text-slate-400 ml-1">%</span>
                                </div>
                                <div className="w-full bg-slate-100 h-2 rounded-full mt-4 overflow-hidden">
                                    <div className={`h-full rounded-full ${viability > 90 ? "bg-emerald-500" : "bg-yellow-500"}`} style={{ width: `${viability}%` }}></div>
                                </div>
                            </div>
                          ) : (
                            <div className="bg-white p-6 rounded-2xl border border-slate-200 flex flex-col justify-center">
                                <p className="text-sm font-semibold text-slate-500 mb-2">Viability</p>
                                <p className="text-sm text-slate-400">Enter a dead-cell count (0 if none) to see viability.</p>
                            </div>
                          )}
                      </div>

                      {/* Yield Section */}
                      {vol > 0 && (
                          <div className="bg-white p-6 rounded-2xl border border-slate-200 flex items-center justify-between">
                              <div>
                                  <p className="text-sm font-semibold text-slate-500">Total yield</p>
                                  <p className="text-slate-400 text-xs mt-1">{state.deadCount === '' ? 'Live cells only (no dead count entered)' : 'Live + dead'}, based on {vol} mL volume</p>
                              </div>
                              <div className="text-right">
                                  <div className="text-xs text-slate-400">{formatScientific(liveConc * vol)} live</div>
                                  <span className="text-3xl font-bold text-slate-900">{formatScientific(totalCells)}</span>
                                  <span className="text-sm font-semibold text-slate-500 ml-2">total cells</span>
                              </div>
                          </div>
                      )}

                      {/* Breakdown */}
                      <div className="bg-slate-100 p-5 rounded-xl text-xs font-mono text-slate-600 space-y-2">
                          <div className="font-bold text-slate-800 border-b border-slate-200 pb-1 mb-2">Working (live cells)</div>
                          <p>Avg/Square = {live} / {squares} = {(live/squares).toFixed(2)}</p>
                          <p>Conc = Avg × Dilution ({df}) × {HEMOCYTOMETER_FACTOR.toLocaleString()}</p>
                          <p>     = {(live/squares).toFixed(2)} × {df} × {HEMOCYTOMETER_FACTOR.toLocaleString()}</p>
                          <p>     = {formatScientific(liveConc)} cells/mL</p>
                      </div>

                  </div>
              ) : (
                  <p className="text-sm text-slate-500 py-12 text-center">Enter a live-cell count and the number of squares counted.</p>
              )}
           </Card>
        </div>
      </div>
    </div>
  );
};

export default CellCount;