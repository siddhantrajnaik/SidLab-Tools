import React, { useState } from 'react';
import { AlertTriangle, CheckCircle, RefreshCw, ArrowRight, XCircle, Activity, TestTubes, Droplets, Scale } from 'lucide-react';
import { PageHeader, Card, Input, Button } from '../components/UI';
import { safeNum, formatScientific } from '../utils';

type OopsMode = 'prep' | 'concentration' | 'ph' | 'moi';
type Severity = 'minor' | 'moderate' | 'critical' | 'fatal';
type PrepType = 'mass' | 'volume';

interface OopsState {
  mode: OopsMode;
  
  // Prep Error (New)
  prepType: PrepType;
  prepMassTarget: number | '';
  prepMassActual: number | '';
  prepVolTarget: number | '';
  prepVolActual: number | '';
  prepSoluteMass: number | ''; // Mass of solute present when volume error occurred

  // Concentration
  targetConc: number | '';
  actualConc: number | ''; 
  currentVol: number | '';
  
  // pH
  targetPh: number | '';
  actualPh: number | '';
  
  // MOI
  targetMoi: number | '';
  cellCount: number | '';
  virusTiter: number | ''; // pfu/mL
  virusVolAdded: number | ''; // uL
}

const OopsCalculator: React.FC = () => {
  const [state, setState] = useState<OopsState>({
    mode: 'prep',
    prepType: 'mass',
    prepMassTarget: '', prepMassActual: '', prepVolTarget: '', prepVolActual: '', prepSoluteMass: '',
    targetConc: '', actualConc: '', currentVol: '',
    targetPh: '', actualPh: '',
    targetMoi: '', cellCount: '', virusTiter: '', virusVolAdded: ''
  });

  const [result, setResult] = useState<{
    /** How far off you are, in whatever unit makes sense for this mode. */
    metric: { label: string; value: string } | null;
    severity: Severity;
    header: string;
    message: string;
    correction: React.ReactNode;
    actionType: 'dilute' | 'add' | 'remake' | 'ok';
  } | null>(null);

  const [error, setError] = useState<string | null>(null);

  const handleModeChange = (m: OopsMode) => {
    setState(prev => ({ ...prev, mode: m }));
    setResult(null);
    setError(null);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setState(prev => ({ ...prev, [e.target.name]: e.target.value === '' ? '' : parseFloat(e.target.value) }));
    setResult(null);
    setError(null);
  };

  const calculate = () => {
    const { mode } = state;
    setError(null);
    const missing = 'Fill in every field above (all values must be greater than 0).';
    let errorPct = 0;
    let severity: Severity = 'minor';
    let phSeverity: Severity | null = null;
    let metric: { label: string; value: string } | null = null;
    let header = '';
    let message = '';
    let correction: React.ReactNode = '';
    let actionType: 'dilute' | 'add' | 'remake' | 'ok' = 'ok';

    // --- PREP ERROR LOGIC (Practical) ---
    if (mode === 'prep') {
        if (state.prepType === 'mass') {
            // Added too much/little mass
            const desired = safeNum(state.prepMassTarget);
            const actual = safeNum(state.prepMassActual);
            const plannedVol = safeNum(state.prepVolTarget);

            if (!desired || !actual || !plannedVol) { setError(missing); return; }

            errorPct = ((actual - desired) / desired) * 100;

            if (Math.abs(errorPct) < 1) {
                header = "Within 1% of target";
                message = "The mass difference is negligible.";
                actionType = 'ok';
            } else if (errorPct > 0) {
                // Added too much solute -> Too Concentrated
                // Fix: Increase total volume
                // Ratio: Actual / Desired
                const newTotalVol = plannedVol * (actual / desired);
                const volToAdd = newTotalVol - plannedVol;

                header = "Too much solute added";
                message = `You added ${actual} instead of ${desired} (${errorPct.toFixed(1)}% extra).`;
                correction = (
                    <span>
                        Increase the total solution volume to <strong className="text-blue-600">{formatScientific(newTotalVol)}</strong> (same unit as the planned volume).
                        <br/>
                        <span className="text-sm text-slate-500 mt-2 block">
                            Add about <strong>{formatScientific(volToAdd)}</strong> of solvent to your current preparation.
                        </span>
                    </span>
                );
                actionType = 'dilute';
            } else {
                // Added too little solute -> Too Dilute
                // Fix: Add more solute
                const missing = desired - actual;
                header = "Too little solute added";
                message = `You added ${actual} instead of ${desired}.`;
                correction = (
                    <span>
                        Add <strong className="text-emerald-600">{formatScientific(missing)}</strong> more solute (same unit as the masses above).
                    </span>
                );
                actionType = 'add';
            }
        } else {
            // Volume Error (Added too much/little liquid)
            const desiredVol = safeNum(state.prepVolTarget);
            const actualVol = safeNum(state.prepVolActual);
            const soluteMass = safeNum(state.prepSoluteMass);

            if (!desiredVol || !actualVol || !soluteMass) { setError(missing); return; }

            errorPct = ((actualVol - desiredVol) / desiredVol) * 100;

            if (Math.abs(errorPct) < 1) {
                header = "Within 1% of target";
                message = "The volume difference is negligible.";
                actionType = 'ok';
            } else if (errorPct > 0) {
                // Too much liquid -> Too Dilute
                // Fix: Add more solute to maintain concentration for the new larger volume
                // Target Conc = Mass / DesiredVol
                // New Mass Needed = Target Conc * ActualVol
                const targetConc = soluteMass / desiredVol;
                const newMassNeeded = targetConc * actualVol;
                const massToAdd = newMassNeeded - soluteMass;

                header = "Too much liquid added";
                message = `You filled to ${actualVol} instead of ${desiredVol}. The solution is dilute.`;
                correction = (
                    <span>
                         Add <strong className="text-emerald-600">{formatScientific(massToAdd)}</strong> more solute (same unit as the solute mass).
                         <br/>
                         <span className="text-xs text-slate-400 mt-1 block">
                            This gives a larger volume at the intended concentration.
                         </span>
                    </span>
                );
                actionType = 'add';
            } else {
                // Too little liquid -> Too Concentrated
                // Fix: Add liquid
                const volToAdd = desiredVol - actualVol;
                header = "Too little liquid added";
                message = `You have ${actualVol} but need ${desiredVol}.`;
                correction = (
                    <span>
                        Add <strong className="text-blue-600">{formatScientific(volToAdd)}</strong> of solvent (same unit as the volumes above) to reach the target volume.
                    </span>
                );
                actionType = 'dilute';
            }
        }
    }

    // --- CONCENTRATION LOGIC ---
    if (mode === 'concentration') {
        const target = safeNum(state.targetConc);
        const actual = safeNum(state.actualConc);
        const vol = safeNum(state.currentVol);

        if (!target || !actual || !vol) { setError(missing); return; }

        errorPct = ((actual - target) / target) * 100;
        
        if (Math.abs(errorPct) < 1) {
             header = "Within 1% of target";
             message = "The concentration difference is negligible.";
             correction = "No adjustment needed.";
             actionType = 'ok';
        } else if (errorPct > 0) {
             // Too Concentrated (Added too much solute)
             // Formula: C1V1 = C2V2 => Actual * Vol = Target * FinalVol
             const finalVol = (actual * vol) / target;
             const addVol = finalVol - vol;
             
             header = "Too concentrated";
             message = `You are ${errorPct.toFixed(1)}% over target.`;
             correction = (
                <span>
                    Add <strong className="text-blue-600">{formatScientific(addVol)}</strong> of solvent to your current {vol} (same volume unit as entered).
                    <br/><span className="text-sm text-slate-500 mt-1 block">Final total volume: {formatScientific(finalVol)}</span>
                </span>
             );
             actionType = 'dilute';
        } else {
             // Too Dilute (Added too much water)
             // We need to add mass to the current volume to bring it UP to target.
             const missingAmount = (target * vol) - (actual * vol);
             
             header = "Too dilute";
             message = `You are ${Math.abs(errorPct).toFixed(1)}% under target.`;
             correction = (
                 <span>
                    Add <strong className="text-emerald-600">{formatScientific(missingAmount)}</strong> of solute directly to your current solution, in concentration unit × volume unit (e.g. mM × mL = µmol; mg/mL × mL = mg).
                    <br/><span className="text-sm text-slate-500 mt-1 block">Do not add more liquid. Dissolve gently.</span>
                 </span>
             );
             actionType = 'add';
        }
    }

    // --- pH LOGIC ---
    if (mode === 'ph') {
        const target = safeNum(state.targetPh);
        const actual = safeNum(state.actualPh);
        // pH 0 is a real reading (1 M strong acid), so test for an empty field, not falsy.
        if (state.targetPh === '' || state.actualPh === '' || isNaN(target) || isNaN(actual)) {
            setError('Enter both the target and the actual pH.'); return;
        }

        const diff = actual - target; // + means too basic, - means too acidic
        // pH is logarithmic, so there is no meaningful percentage to grade: being 0.5
        // units out is a 3-fold error in [H+] whatever the pH happens to be. Grade by the
        // offset itself, and report it in pH units rather than inventing a percentage.
        const offset = Math.abs(diff);
        phSeverity = offset < 0.1 ? 'minor' : offset < 0.5 ? 'moderate' : offset < 1 ? 'critical' : 'fatal';
        metric = { label: 'Off by', value: `${offset.toFixed(2)} pH units (${Math.pow(10, offset).toFixed(1)}× in [H⁺])` };

        if (Math.abs(diff) < 0.05) {
             header = "Within 0.05 of target";
             message = `pH ${actual} is close enough to target.`;
             correction = "No adjustment needed.";
             actionType = 'ok';
        } else if (diff > 0) {
             // Too Basic
             header = "Too basic (pH high)";
             message = `Above target by ${diff.toFixed(2)} pH units.`;
             if (diff > 2) {
                 correction = "Critical error (>100x [H+]). Adding enough acid to fix this will significantly alter salt concentration/ionic strength. Remake recommended.";
                 actionType = 'remake';
             } else {
                 correction = "Add acid (HCl) dropwise. Calculate the volume from the acid molarity if known; otherwise titrate slowly.";
                 actionType = 'add';
             }
        } else {
             // Too Acidic
             header = "Too acidic (pH low)";
             message = `Below target by ${Math.abs(diff).toFixed(2)} pH units.`;
             if (Math.abs(diff) > 2) {
                 correction = "Critical error. Adding base will alter ionic strength significantly. Remake recommended.";
                 actionType = 'remake';
             } else {
                 correction = "Add base (NaOH) dropwise. Watch for temperature spikes.";
                 actionType = 'add';
             }
        }
    }

    // --- MOI LOGIC ---
    if (mode === 'moi') {
        const target = safeNum(state.targetMoi);
        const cells = safeNum(state.cellCount);
        const titer = safeNum(state.virusTiter); 
        const volAddeduL = safeNum(state.virusVolAdded);
        
        if (!target || !cells || !titer || !volAddeduL) { setError(missing); return; }

        const volAddedmL = volAddeduL / 1000;
        const actualMoi = (titer * volAddedmL) / cells;
        // Three significant figures: MOIs of 0.001 are routine, and toFixed(2) printed them as 0.00.
        const moiStr = String(parseFloat(actualMoi.toPrecision(3)));
        
        errorPct = ((actualMoi - target) / target) * 100;

        if (Math.abs(errorPct) < 10) {
             header = "Within 10% of target";
             message = `Actual MOI ${moiStr} is close to target.`;
             correction = "Proceed.";
             actionType = 'ok';
        } else if (errorPct > 0) {
            // Volume of virus that *should* have gone in for the target MOI.
            const wantedVoluL = ((target * cells) / titer) * 1000;
            header = "MOI too high";
            message = `Actual: ${moiStr} (target: ${target})`;
            correction = (
                <span>
                    Target volume was <strong className="text-blue-600">{formatScientific(wantedVoluL)} μL</strong>, you added {volAddeduL} μL.
                    <br/>
                    <span className="text-sm text-slate-500 mt-2 block">
                        If not yet incubated, wash the cells and re-inoculate. Otherwise scale the culture up by
                        <strong> {(actualMoi / target).toFixed(2)}×</strong> more cells to bring the MOI back to target, and watch for toxicity.
                    </span>
                </span>
            );
            actionType = Math.abs(errorPct) > 100 ? 'remake' : 'dilute';
        } else {
            header = "MOI too low";
            message = `Actual: ${moiStr} (target: ${target})`;
            const vTotalmL = (target * cells) / titer;
            const vTotaluL = vTotalmL * 1000;
            const missing = vTotaluL - volAddeduL;
            correction = <span>Add <strong className="text-emerald-600">{formatScientific(missing)} μL</strong> more virus stock.</span>;
            actionType = 'add';
        }
    }

    // Determine Severity
    const absErr = Math.abs(errorPct);
    if (actionType === 'remake') severity = 'fatal';
    else if (phSeverity) severity = phSeverity;
    else if (absErr < 5) severity = 'minor';
    else if (absErr < 20) severity = 'moderate';
    else severity = 'critical';

    // Every mode but pH is a straight percentage off target.
    if (!metric && actionType !== 'ok') {
      metric = { label: 'Off by', value: `${errorPct > 0 ? '+' : ''}${errorPct.toFixed(1)}%` };
    }

    setResult({ metric, severity, header, message, correction, actionType });
  };

  const getSeverityColor = (s: Severity) => {
      switch(s) {
          case 'minor': return 'bg-emerald-100 text-emerald-800 border-emerald-200';
          case 'moderate': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
          case 'critical': return 'bg-orange-100 text-orange-800 border-orange-200';
          case 'fatal': return 'bg-red-100 text-red-800 border-red-200';
      }
  };

  return (
    <div className="space-y-6">
      <PageHeader 
        title="Oops Calculator" 
        description="Corrects a weighing, volume, concentration, pH or MOI mistake."
      />

      {/* Mode Selector */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {[
            { id: 'prep', label: 'Weighing or volume', icon: Scale },
            { id: 'concentration', label: 'Concentration', icon: Droplets },
            { id: 'ph', label: 'pH', icon: Activity },
            { id: 'moi', label: 'Virus MOI', icon: TestTubes }
        ].map(m => (
            <button
                key={m.id}
                onClick={() => handleModeChange(m.id as OopsMode)}
                aria-pressed={state.mode === m.id}
                className={`p-4 rounded-2xl border transition-colors flex flex-col items-center justify-center space-y-2
                    ${state.mode === m.id 
                        ? 'bg-slate-900 text-white border-slate-900' 
                        : 'bg-white border-slate-200 text-slate-500 hover:border-pink-300 hover:text-pink-600'
                    }`}
            >
                <m.icon size={24} />
                <span className="font-semibold text-sm">{m.label}</span>
            </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-6 space-y-6">
           <Card title="Diagnose">
              <div className="space-y-6">
                 {/* MODE: Prep Error */}
                 {state.mode === 'prep' && (
                     <>
                        <div className="flex bg-slate-100 p-1 rounded-xl mb-4">
                            <button 
                                onClick={() => { setState(s => ({...s, prepType: 'mass'})); setResult(null); }}
                                className={`flex-1 py-2 text-sm font-bold rounded-lg transition-all ${state.prepType === 'mass' ? 'bg-white shadow-sm text-pink-600' : 'text-slate-500'}`}
                            >
                                Wrong mass
                            </button>
                            <button 
                                onClick={() => { setState(s => ({...s, prepType: 'volume'})); setResult(null); }}
                                className={`flex-1 py-2 text-sm font-bold rounded-lg transition-all ${state.prepType === 'volume' ? 'bg-white shadow-sm text-pink-600' : 'text-slate-500'}`}
                            >
                                Wrong volume
                            </button>
                        </div>

                        {state.prepType === 'mass' ? (
                            <>
                                <div className="grid grid-cols-2 gap-4">
                                    <Input label="Intended mass" name="prepMassTarget" value={state.prepMassTarget} onChange={handleChange} placeholder="e.g. 422g" unit="g/mg"/>
                                    <Input label="Mass added" name="prepMassActual" value={state.prepMassActual} onChange={handleChange} placeholder="e.g. 436g" unit="g/mg"/>
                                </div>
                                <Input label="Planned total volume" name="prepVolTarget" value={state.prepVolTarget} onChange={handleChange} placeholder="The volume you intended to make" unit="mL/L"/>
                            </>
                        ) : (
                            <>
                                <div className="grid grid-cols-2 gap-4">
                                    <Input label="Intended volume" name="prepVolTarget" value={state.prepVolTarget} onChange={handleChange} placeholder="e.g. 400" unit="mL"/>
                                    <Input label="Volume added" name="prepVolActual" value={state.prepVolActual} onChange={handleChange} placeholder="e.g. 500" unit="mL"/>
                                </div>
                                <Input label="Solute mass in solution" name="prepSoluteMass" value={state.prepSoluteMass} onChange={handleChange} placeholder="Total mass of powder currently inside" unit="g/mg"/>
                            </>
                        )}
                     </>
                 )}

                 {state.mode === 'concentration' && (
                     <>
                        <p className="text-xs text-slate-500">
                            For a solution whose actual concentration you have measured (e.g. by absorbance).
                        </p>
                        <Input label="Target concentration" name="targetConc" value={state.targetConc} onChange={handleChange} placeholder="e.g. 50 mM" />
                        <Input label="Measured concentration" name="actualConc" value={state.actualConc} onChange={handleChange} placeholder="Measured" />
                        <Input label="Current volume" name="currentVol" value={state.currentVol} onChange={handleChange} placeholder="Total volume" />
                     </>
                 )}

                 {state.mode === 'ph' && (
                     <>
                        <Input label="Target pH" name="targetPh" value={state.targetPh} onChange={handleChange} placeholder="e.g. 7.4" />
                        <Input label="Actual pH" name="actualPh" value={state.actualPh} onChange={handleChange} placeholder="Reading" />
                     </>
                 )}

                 {state.mode === 'moi' && (
                     <>
                        <Input label="Target MOI" name="targetMoi" value={state.targetMoi} onChange={handleChange} placeholder="e.g. 5" />
                        <Input label="Number of cells" name="cellCount" value={state.cellCount} onChange={handleChange} placeholder="Total cells" />
                        <Input label="Viral titre (pfu/mL)" name="virusTiter" value={state.virusTiter} onChange={handleChange} placeholder="Stock conc" />
                        <Input label="Virus volume added (µL)" name="virusVolAdded" value={state.virusVolAdded} onChange={handleChange} placeholder="Added vol" />
                     </>
                 )}

                 {error && (
                    <div className="flex items-center p-3 rounded-xl bg-red-50 text-red-700 text-sm border border-red-100">
                        <AlertTriangle className="h-4 w-4 mr-2 flex-shrink-0" />
                        {error}
                    </div>
                 )}

                 <Button onClick={calculate} size="lg" className="w-full bg-slate-900 hover:bg-slate-800 text-white">
                    Calculate fix
                 </Button>
              </div>
           </Card>
        </div>

        <div className="lg:col-span-6 space-y-6">
           {result ? (
               <Card title="Correction" className={`h-full border-2 ${result.severity === 'fatal' ? 'border-red-200 bg-red-50/30' : 'border-slate-200'}`}>
                  <div className="space-y-6">
                      <div className="flex items-center justify-between">
                          <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide border ${getSeverityColor(result.severity)}`}>
                             {result.severity}
                          </span>
                          {result.metric && (
                            <span className="text-xs text-slate-500">
                              {result.metric.label} <span className="font-mono font-bold text-slate-700">{result.metric.value}</span>
                            </span>
                          )}
                      </div>

                      <div className="text-center py-6">
                         {result.actionType === 'ok' && <CheckCircle className="mx-auto h-16 w-16 text-emerald-400 mb-4" />}
                         {result.actionType === 'dilute' && <Droplets className="mx-auto h-16 w-16 text-blue-400 mb-4" />}
                         {result.actionType === 'add' && <RefreshCw className="mx-auto h-16 w-16 text-emerald-500 mb-4" />}
                         {result.actionType === 'remake' && <XCircle className="mx-auto h-16 w-16 text-red-500 mb-4" />}
                         
                         <h3 className="text-xl font-bold text-slate-900">{result.header}</h3>
                         <p className="text-slate-500 mt-2">{result.message}</p>
                      </div>

                      <div className="bg-white p-6 rounded-2xl border border-slate-200">
                          <h4 className="font-bold text-slate-700 mb-2 flex items-center">
                              <ArrowRight className="mr-2 h-4 w-4 text-red-500" />
                              Fix
                          </h4>
                          <div className="text-slate-800 text-lg leading-relaxed">
                              {result.correction}
                          </div>
                      </div>

                      {result.severity === 'critical' || result.severity === 'fatal' ? (
                          <div className="text-xs text-red-600 bg-red-50 p-3 rounded-lg border border-red-100">
                              <b>Warning:</b> Large corrections introduce errors. For sensitive experiments, start over.
                          </div>
                      ) : null}
                  </div>
               </Card>
           ) : (
               <div className="h-full flex items-center justify-center text-center border border-dashed border-slate-200 rounded-2xl p-12 bg-slate-50">
                  <p className="text-sm text-slate-500">Enter what you intended and what you actually did.</p>
               </div>
           )}
        </div>
      </div>
    </div>
  );
};

export default OopsCalculator;