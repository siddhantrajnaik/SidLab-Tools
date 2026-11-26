import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import { Dna, Printer, AlertCircle, Thermometer, FlaskConical, CheckCircle, XCircle, RefreshCw, ArrowRight, ArrowLeft } from 'lucide-react';
import { PageHeader, Card, Button, Input } from '../components/UI';
import { safeNum } from '../utils';
import { cleanSequence, reverseComplement } from '../lib/sequence';
import {
    calculatePrimerProps, annealingTemp, effectiveMonovalent, taqSalt,
    DEFAULT_SALT, type PrimerResult, type SaltConditions, type Polymerase,
} from '../lib/tm';
import { selfDimer, crossDimer, hairpin, structurePenalty, worstSeverity, type Structure } from '../lib/dimer';

// --- Types & Constants ---
type Mode = 'analyze' | 'design';

// Design-mode shapes. The per-primer maths lives in lib/tm.ts; these describe how the
// designer arranges candidates into pairs.
interface CandidatePrimer extends PrimerResult {
    start: number;
    end: number;
    strand: 'sense' | 'antisense';
}

interface PrimerPair {
    id: string;
    /** Worst secondary-structure severity across both primers and their cross-dimer. */
    structureVerdict: 'ok' | 'warn' | 'bad';
    forward: CandidatePrimer;
    reverse: CandidatePrimer;
    productSize: number;
    tmDiff: number;
    score: number;
}

const designPrimers = (
    template: string,
    config: {
        minProd: number, maxProd: number,
        minLen: number, maxLen: number,
        minTm: number, maxTm: number,
        optTm: number
    },
    primerConcNm: number,
    salt: SaltConditions
): PrimerPair[] => {
    const seq = cleanSequence(template);
    const len = seq.length;
    if (len < config.minProd) return [];

    const forwardCandidates: CandidatePrimer[] = [];
    const reverseCandidates: CandidatePrimer[] = [];

    // Loose scan
    // A forward primer can start as late as len − minProd and still leave room for the product.
    for (let i = 0; i <= len - config.minProd; i++) {
        for (let l = config.minLen; l <= config.maxLen; l++) {
            if (i + l > len) break;
            const sub = seq.substring(i, i + l);
            const props = calculatePrimerProps(sub, primerConcNm, salt);
            if (props.isValid && props.tmNN >= (config.minTm - 5) && props.tmNN <= (config.maxTm + 5)) {
                forwardCandidates.push({ ...props, start: i, end: i + l - 1, strand: 'sense' });
            }
        }
    }

    for (let i = config.minProd - 1; i < len; i++) {
        for (let l = config.minLen; l <= config.maxLen; l++) {
            if (i - l < 0) continue;
            const start = i - l + 1;
            const end = i;
            const templateSegment = seq.substring(start, end + 1);
            const primerSeq = reverseComplement(templateSegment);
            const props = calculatePrimerProps(primerSeq, primerConcNm, salt);
            if (props.isValid && props.tmNN >= (config.minTm - 5) && props.tmNN <= (config.maxTm + 5)) {
                reverseCandidates.push({ ...props, start: start, end: end, strand: 'antisense' });
            }
        }
    }

    const pairs: PrimerPair[] = [];
    const MAX_CANDIDATES = 300;
    forwardCandidates.sort((a, b) => Math.abs(a.tmNN - config.optTm) - Math.abs(b.tmNN - config.optTm));
    reverseCandidates.sort((a, b) => Math.abs(a.tmNN - config.optTm) - Math.abs(b.tmNN - config.optTm));

    const topFwd = forwardCandidates.slice(0, MAX_CANDIDATES);
    const topRev = reverseCandidates.slice(0, MAX_CANDIDATES);

    for (const f of topFwd) {
        for (const r of topRev) {
            // The primers must not overlap: the reverse one starts after the forward one ends.
            if (r.start <= f.end) continue;
            const pSize = r.end - f.start + 1;
            if (pSize < config.minProd || pSize > config.maxProd) continue;
            // Strict check
            if (f.tmNN < config.minTm || f.tmNN > config.maxTm) continue;
            if (r.tmNN < config.minTm || r.tmNN > config.maxTm) continue;

            const tmDiff = Math.abs(f.tmNN - r.tmNN);
            if (tmDiff > 5) continue;

            const tmPenalty = Math.abs(f.tmNN - config.optTm) + Math.abs(r.tmNN - config.optTm);
            const diffPenalty = tmDiff * 2;
            const gcPenalty = (Math.abs(f.gc - 50) + Math.abs(r.gc - 50)) * 0.1;
            const fClamp = (f.cleanSeq.endsWith('G') || f.cleanSeq.endsWith('C')) ? 0 : 2;
            const rClamp = (r.cleanSeq.endsWith('G') || r.cleanSeq.endsWith('C')) ? 0 : 2;

            // Secondary structure is the most common reason a well-matched pair still
            // fails, so it is scored alongside Tm rather than left to the user to spot.
            const structures = [
                selfDimer(f.cleanSeq), selfDimer(r.cleanSeq),
                hairpin(f.cleanSeq), hairpin(r.cleanSeq),
                crossDimer(f.cleanSeq, r.cleanSeq),
            ];
            const structPenalty = structures.reduce((sum, s) => sum + structurePenalty(s), 0);

            const score = tmPenalty + diffPenalty + gcPenalty + fClamp + rClamp + structPenalty;

            pairs.push({
                structureVerdict: worstSeverity(...structures),
                id: `${f.start}-${r.end}`,
                forward: f,
                reverse: r,
                productSize: pSize,
                tmDiff,
                score
            });
        }
    }

    return pairs.sort((a, b) => a.score - b.score).slice(0, 20);
};

// --- Main Page Component ---

const PrimerAnalysis: React.FC = () => {
    const [mode, setMode] = useState<Mode>('analyze');

    // Analysis State
    const [fwdInput, setFwdInput] = useState('');
    const [revInput, setRevInput] = useState('');

    // Design State
    const [templateInput, setTemplateInput] = useState('');
    const [designConfig, setDesignConfig] = useState({
        minProd: 100, maxProd: 1000,
        minLen: 18, maxLen: 24,
        minTm: 55, maxTm: 65,
        optTm: 60
    });
    const [designResults, setDesignResults] = useState<PrimerPair[]>([]);
    const [isDesigning, setIsDesigning] = useState(false);
    const [hasSearched, setHasSearched] = useState(false);
    const [selectedPairId, setSelectedPairId] = useState<string | null>(null);
    const designRun = useRef(0);

    // Shared Config
    const [polymerase, setPolymerase] = useState<Polymerase>('q5');
    const [primerConc, setPrimerConc] = useState<number>(500);
    const [salt, setSalt] = useState<SaltConditions>(DEFAULT_SALT);

    // Logic
    const fwd = useMemo(() => calculatePrimerProps(fwdInput, primerConc, salt), [fwdInput, primerConc, salt]);
    const rev = useMemo(() => calculatePrimerProps(revInput, primerConc, salt), [revInput, primerConc, salt]);
    const analysisTmDiff = fwd.isValid && rev.isValid ? Math.abs(fwd.tmNN - rev.tmNN) : 0;

    const structures = useMemo(() => {
        if (!fwd.isValid && !rev.isValid) return [];
        const out: { label: string; s: Structure }[] = [];
        if (fwd.isValid) {
            out.push({ label: 'Forward self-dimer', s: selfDimer(fwd.cleanSeq) });
            out.push({ label: 'Forward hairpin', s: hairpin(fwd.cleanSeq) });
        }
        if (rev.isValid) {
            out.push({ label: 'Reverse self-dimer', s: selfDimer(rev.cleanSeq) });
            out.push({ label: 'Reverse hairpin', s: hairpin(rev.cleanSeq) });
        }
        if (fwd.isValid && rev.isValid) {
            out.push({ label: 'Cross-dimer (F + R)', s: crossDimer(fwd.cleanSeq, rev.cleanSeq) });
        }
        return out;
    }, [fwd, rev]);
    // The Taq rule is applied to a Tm without the Mg²⁺ term (see annealingTemp); shown
    // beside the result so the working can be checked.
    const taqTm = useMemo(() => {
        if (polymerase !== 'taq' || !fwd.isValid || !rev.isValid) return null;
        const f = calculatePrimerProps(fwdInput, primerConc, taqSalt(salt));
        const r = calculatePrimerProps(revInput, primerConc, taqSalt(salt));
        return f.isValid && r.isValid ? { f, r } : null;
    }, [polymerase, fwd, rev, fwdInput, revInput, primerConc, salt]);
    const analysisTa = useMemo(() => {
        if (!fwd.isValid || !rev.isValid) return null;
        if (polymerase !== 'taq') return annealingTemp(polymerase, fwd, rev);
        return taqTm ? annealingTemp('taq', taqTm.f, taqTm.r) : null;
    }, [fwd, rev, polymerase, taqTm]);

    const handleDesign = useCallback(async () => {
        if (!templateInput) return;
        setIsDesigning(true);
        setHasSearched(true);
        setDesignResults([]);
        const run = ++designRun.current;
        setTimeout(() => {
            const pairs = designPrimers(templateInput, designConfig, primerConc, salt);
            // Inputs changed while this ran: its results belong to the old inputs.
            if (run !== designRun.current) return;
            setDesignResults(pairs);
            if (pairs.length > 0) setSelectedPairId(pairs[0].id);
            setIsDesigning(false);
        }, 50);
    }, [templateInput, designConfig, primerConc, salt]);

    // Results belong to the inputs they were computed from. Clear them when any of those
    // change, so the listed Tm values never sit beside different conditions or a new template.
    useEffect(() => {
        designRun.current++;
        setIsDesigning(false);
        setDesignResults([]);
        setSelectedPairId(null);
        setHasSearched(false);
    }, [templateInput, designConfig, primerConc, salt]);

    const selectedPair = designResults.find(p => p.id === selectedPairId);

    // ===============================================
    // MODE: DESIGN
    // ===============================================
    if (mode === 'design') {
        const setCfg = (key: keyof typeof designConfig) => (e: React.ChangeEvent<HTMLInputElement>) =>
            setDesignConfig(p => ({ ...p, [key]: safeNum(e.target.value) }));
        const unit = (u: string) => <span className="text-xs font-bold text-slate-500">{u}</span>;

        return (
            <div className="space-y-8">
                <PageHeader
                    title="Primer designer"
                    description="Finds primer pairs in a template, ranked by Tm match and secondary structure."
                    action={
                        <Button variant="outline" onClick={() => setMode('analyze')} icon={<ArrowLeft size={16} />}>
                            Back to analysis
                        </Button>
                    }
                />

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    <div className="lg:col-span-4 space-y-6">
                        <Card title="Parameters">
                            <div className="space-y-6">
                                <div className="space-y-2">
                                    <label htmlFor="template-seq" className="text-sm font-semibold text-slate-900 ml-1">Template sequence</label>
                                    <textarea
                                        id="template-seq"
                                        value={templateInput}
                                        onChange={(e) => setTemplateInput(e.target.value)}
                                        className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 text-slate-900 font-mono text-xs h-32 focus:bg-white focus:border-pink-500 focus:ring-2 focus:ring-pink-500/20 transition-colors resize-none"
                                        placeholder="Paste DNA sequence"
                                    />
                                    <div className="text-right text-xs text-slate-400 font-mono">
                                        {cleanSequence(templateInput).length} bp
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <Input label="Min product" value={designConfig.minProd} onChange={setCfg('minProd')} rightElement={unit('bp')} />
                                    <Input label="Max product" value={designConfig.maxProd} onChange={setCfg('maxProd')} rightElement={unit('bp')} />
                                    <Input label="Min Tm" value={designConfig.minTm} onChange={setCfg('minTm')} rightElement={unit('°C')} />
                                    <Input label="Max Tm" value={designConfig.maxTm} onChange={setCfg('maxTm')} rightElement={unit('°C')} />
                                </div>

                                <p className="text-xs text-slate-500 ml-1">
                                    Tm uses the primer concentration ({primerConc} nM) and buffer ({salt.monovalentMM} mM
                                    monovalent, {salt.mgMM} mM Mg²⁺, {salt.dNTPsMM} mM dNTPs) set in analysis mode.
                                </p>

                                <Button
                                    onClick={handleDesign}
                                    disabled={isDesigning || templateInput.length < 20}
                                    className="w-full"
                                    icon={isDesigning ? <RefreshCw size={16} className="animate-spin" /> : undefined}
                                >
                                    {isDesigning ? 'Searching…' : 'Find primers'}
                                </Button>
                            </div>
                        </Card>
                    </div>

                    <div className="lg:col-span-8">
                        {designResults.length > 0 ? (
                            <div className="space-y-6">
                                {selectedPair && (
                                    <Card>
                                        <div className="flex justify-between items-start mb-6">
                                            <div>
                                                <div className="text-sm font-semibold text-slate-500 mb-1">Selected pair</div>
                                                <div className="text-3xl font-bold text-slate-900">{selectedPair.productSize} bp <span className="text-lg text-slate-500 font-normal">amplicon</span></div>
                                            </div>
                                            <div className="bg-slate-50 text-slate-700 px-3 py-1 rounded-full text-xs font-bold border border-slate-200">
                                                Score: {selectedPair.score.toFixed(1)}
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                                            <div>
                                                <div className="flex items-center space-x-2 mb-2">
                                                    <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-xs font-bold">F</span>
                                                    <span className="text-slate-900 font-bold text-sm">Forward (sense)</span>
                                                </div>
                                                <div className="font-mono text-sm text-slate-800 break-all mb-1">{selectedPair.forward.cleanSeq}</div>
                                                <div className="text-xs text-slate-500">Tm: {selectedPair.forward.tmNN.toFixed(1)}°C | GC: {selectedPair.forward.gc.toFixed(0)}%</div>
                                            </div>
                                            <div className="sm:text-right">
                                                <div className="flex items-center space-x-2 mb-2 sm:justify-end">
                                                    <span className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center text-xs font-bold">R</span>
                                                    <span className="text-slate-900 font-bold text-sm">Reverse (antisense)</span>
                                                </div>
                                                <div className="font-mono text-sm text-slate-800 break-all mb-1">{selectedPair.reverse.cleanSeq}</div>
                                                <div className="text-xs text-slate-500">Tm: {selectedPair.reverse.tmNN.toFixed(1)}°C | GC: {selectedPair.reverse.gc.toFixed(0)}%</div>
                                            </div>
                                        </div>
                                    </Card>
                                )}

                                <div className="space-y-2">
                                    {designResults.map((pair, idx) => (
                                        <div
                                            key={pair.id}
                                            onClick={() => setSelectedPairId(pair.id)}
                                            className={`p-4 rounded-2xl flex items-center justify-between cursor-pointer transition-colors border ${selectedPairId === pair.id ? 'bg-white border-slate-400' : 'bg-white border-slate-200 hover:bg-slate-50'}`}
                                        >
                                            <div className="flex items-center space-x-4">
                                                <div className="text-slate-400 font-bold font-mono text-lg w-8">#{idx + 1}</div>
                                                <div>
                                                    <div className="text-slate-900 font-bold">{pair.productSize} bp</div>
                                                    <div className="text-xs text-slate-500 flex space-x-3">
                                                        <span className="text-blue-600">F: {pair.forward.tmNN.toFixed(1)}°</span>
                                                        <span className="text-indigo-600">R: {pair.reverse.tmNN.toFixed(1)}°</span>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="text-right flex items-center gap-3">
                                                <span
                                                    title={pair.structureVerdict === 'ok' ? 'No significant secondary structure' : 'Secondary structure detected'}
                                                    className={`w-2 h-2 rounded-full ${
                                                        pair.structureVerdict === 'ok' ? 'bg-emerald-500'
                                                            : pair.structureVerdict === 'warn' ? 'bg-amber-500' : 'bg-red-500'}`}
                                                />
                                                {selectedPairId === pair.id ? <CheckCircle className="text-emerald-500" size={20} /> : <ArrowRight className="text-slate-300" size={20} />}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ) : (
                            <div className="h-full min-h-[400px] flex flex-col items-center justify-center text-center p-8 border-2 border-dashed border-slate-200 rounded-2xl text-slate-500">
                                {isDesigning ? (
                                    <p>Searching…</p>
                                ) : hasSearched ? (
                                    <>
                                        <XCircle size={40} className="text-red-400 mb-3" />
                                        <h3 className="text-lg font-bold text-slate-900">No pairs found</h3>
                                        <p className="mt-2 max-w-sm">Widen the Tm range or product size.</p>
                                    </>
                                ) : (
                                    <p>Paste a template sequence of at least 20 bases.</p>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        );
    }

    // ===============================================
    // MODE: ANALYZE
    // ===============================================
    return (
        <div className="space-y-8">
            <PageHeader
                title="Primer analysis"
                description="Tm, annealing temperature and dimers for a primer pair."
                action={
                    <div className="flex flex-wrap gap-2">
                        <Button variant="outline" onClick={() => setMode('design')} icon={<ArrowRight size={16} />}>Design from template</Button>
                        <Button variant="outline" onClick={() => window.print()} icon={<Printer size={16} />}>Print report</Button>
                    </div>
                }
            />

            <Card title="Reaction parameters">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                        <label className="text-sm font-semibold text-slate-900">Polymerase</label>
                        <div className="relative">
                            <select
                                value={polymerase}
                                onChange={(e) => setPolymerase(e.target.value as Polymerase)}
                                className="block w-full appearance-none rounded-2xl border-slate-200 bg-slate-50 py-3 pl-4 pr-10 text-slate-900 focus:bg-white focus:border-pink-500 focus:ring-2 focus:ring-pink-500/20 sm:text-sm transition-all"
                            >
                                <option value="q5">Q5 High-Fidelity</option>
                                <option value="phusion">Phusion High-Fidelity (HF Buffer)</option>
                                <option value="taq">Standard Taq / OneTaq</option>
                            </select>
                            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-slate-500">
                                <FlaskConical size={16} />
                            </div>
                        </div>
                        <p className="text-xs text-slate-500 ml-1">
                            Annealing rule: {polymerase === 'q5'
                                ? 'Ta = Tm + 3°C (max 72°C), on the Tm in your buffer'
                                : polymerase === 'phusion'
                                    ? 'Thermo’s rule (lower Tm, +3°C above 20 nt) only holds for Tm from Thermo’s own calculator, which this app does not reproduce'
                                    : 'Ta = Tm − 5°C (max 68°C), on the Tm without Mg²⁺, as NEB’s calculator computes it'}
                            {' '}— applied to the lower-Tm primer.
                        </p>
                    </div>
                    <Input
                        label="Primer concentration"
                        value={primerConc}
                        onChange={(e) => setPrimerConc(safeNum(e.target.value))}
                        placeholder="500"
                        rightElement={<span className="text-xs font-bold text-slate-500">nM</span>}
                    />
                </div>

                <div className="mt-6 pt-6 border-t border-slate-100">
                    <div className="flex items-baseline justify-between mb-3">
                        <h4 className="text-sm font-semibold text-slate-900">Buffer composition</h4>
                        <span className="text-xs text-slate-400">Defaults match a standard 1× HF buffer</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <Input
                            label="Monovalent (Na⁺/K⁺)"
                            value={salt.monovalentMM}
                            onChange={(e) => setSalt(s => ({ ...s, monovalentMM: safeNum(e.target.value) }))}
                            rightElement={<span className="text-xs font-bold text-slate-500">mM</span>}
                        />
                        <Input
                            label="Mg²⁺"
                            value={salt.mgMM}
                            onChange={(e) => setSalt(s => ({ ...s, mgMM: safeNum(e.target.value) }))}
                            rightElement={<span className="text-xs font-bold text-slate-500">mM</span>}
                        />
                        <Input
                            label="dNTPs (total)"
                            value={salt.dNTPsMM}
                            onChange={(e) => setSalt(s => ({ ...s, dNTPsMM: safeNum(e.target.value) }))}
                            rightElement={<span className="text-xs font-bold text-slate-500">mM</span>}
                        />
                    </div>
                    <p className="text-xs text-slate-500 mt-2 ml-1">
                        Free Mg²⁺ is converted to a monovalent equivalent, giving an effective{' '}
                        <span className="font-mono font-semibold text-slate-700">{(effectiveMonovalent(salt) * 1000).toFixed(0)} mM</span>.
                        Mg²⁺ raises Tm substantially — omitting it reads several °C low.
                    </p>
                </div>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Input Side */}
                <div className="space-y-6">
                    {/* Forward */}
                    <div className="space-y-3">
                        <h2 className="font-bold text-slate-800 flex items-center">
                            <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-xs mr-2">F</span>
                            Forward primer
                        </h2>
                        <textarea
                            className="w-full p-4 rounded-2xl border-2 border-slate-200 focus:border-blue-500 focus:ring-0 font-mono text-sm uppercase transition-colors"
                            rows={2}
                            placeholder="5'-ATCG...-3'"
                            value={fwdInput}
                            onChange={(e) => setFwdInput(e.target.value)}
                        />
                        {fwd.isValid && <PrimerBadge p={fwd} color="blue" />}
                        {fwd.error && <ErrorMsg msg={fwd.error} />}
                    </div>

                    {/* Reverse */}
                    <div className="space-y-3">
                        <h2 className="font-bold text-slate-800 flex items-center">
                            <span className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center text-xs mr-2">R</span>
                            Reverse primer
                        </h2>
                        <textarea
                            className="w-full p-4 rounded-2xl border-2 border-slate-200 focus:border-indigo-500 focus:ring-0 font-mono text-sm uppercase transition-colors"
                            rows={2}
                            placeholder="5'-ATCG...-3'"
                            value={revInput}
                            onChange={(e) => setRevInput(e.target.value)}
                        />
                        {rev.isValid && <PrimerBadge p={rev} color="indigo" />}
                        {rev.error && <ErrorMsg msg={rev.error} />}
                    </div>
                </div>

                {/* Result Side */}
                <div className="space-y-6">
                    <Card title="Thermodynamics" className="h-full bg-slate-50/50">
                        {fwd.isValid && rev.isValid && polymerase === 'phusion' && (
                            <p className="text-sm text-slate-600 bg-white p-4 rounded-2xl border border-slate-200 mb-6">
                                No annealing temperature for Phusion. Thermo's rule is calibrated against its own
                                Tm calculator (a modified Breslauer method at 50 mM salt); applied to the SantaLucia Tm
                                below it comes out 4–8 °C too low. Use Thermo's or NEB's Tm calculator for Phusion.
                            </p>
                        )}
                        {fwd.isValid && rev.isValid ? (
                            <div className="space-y-6">
                                {analysisTa !== null && (
                                <div className="flex items-center justify-between bg-white p-6 rounded-2xl border border-slate-200">
                                    <div>
                                        <div className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-1">Recommended annealing temp</div>
                                        <div className="text-4xl font-bold text-slate-900">{analysisTa} °C</div>
                                        {taqTm && (
                                            <div className="text-xs text-slate-500 mt-1">
                                                Tm without Mg²⁺: {taqTm.f.tmNN.toFixed(1)} / {taqTm.r.tmNN.toFixed(1)} °C;
                                                {' '}{Math.min(taqTm.f.tmNN, taqTm.r.tmNN).toFixed(1)} − 5{analysisTa === 68 ? ', capped at 68' : ''}
                                            </div>
                                        )}
                                    </div>
                                    <Thermometer size={32} className="text-emerald-500" />
                                </div>
                                )}

                                <div className="space-y-3">
                                    <div className="flex justify-between items-center text-sm p-3 bg-white rounded-xl border border-slate-100">
                                        <span className="text-slate-600">Tm difference (ΔTm)</span>
                                        <span className={`font-mono font-bold ${analysisTmDiff > 5 ? 'text-red-500' : 'text-emerald-600'}`}>
                                            {analysisTmDiff.toFixed(1)} °C
                                        </span>
                                    </div>
                                    <div className="flex justify-between items-center text-sm p-3 bg-white rounded-xl border border-slate-100">
                                        <span className="text-slate-600">Thermodynamics</span>
                                        <span className="text-slate-900">SantaLucia 1998 (NN)</span>
                                    </div>
                                    <div className="flex justify-between items-center text-sm p-3 bg-white rounded-xl border border-slate-100">
                                        <span className="text-slate-600">Salt correction</span>
                                        <span className="text-slate-900">Entropic + Mg²⁺ equiv.</span>
                                    </div>
                                </div>

                                {structures.length > 0 && (
                                    <div className="space-y-3 pt-2">
                                        <div className="flex items-baseline justify-between">
                                            <h4 className="text-sm font-bold text-slate-900">Secondary structure</h4>
                                            <span className="text-[11px] text-slate-400">ΔG°37, kcal/mol</span>
                                        </div>
                                        {structures.map(({ label, s }) => (
                                            <div
                                                key={label}
                                                className={`p-3 rounded-xl border text-sm ${
                                                    s.severity === 'ok' ? 'bg-white border-slate-100'
                                                        : s.severity === 'warn' ? 'bg-amber-50 border-amber-100'
                                                            : 'bg-red-50 border-red-100'}`}
                                            >
                                                <div className="flex justify-between items-center">
                                                    <span className="text-slate-700 flex items-center">
                                                        {s.severity === 'ok'
                                                            ? <CheckCircle size={14} className="mr-1.5 text-emerald-500" />
                                                            : <AlertCircle size={14} className={`mr-1.5 ${s.severity === 'warn' ? 'text-amber-500' : 'text-red-500'}`} />}
                                                        {label}
                                                        {s.involves3Prime && s.severity !== 'ok' && (
                                                            <span className="ml-2 px-1.5 py-0.5 rounded bg-red-100 text-red-700 text-[10px] font-bold uppercase">3′ end</span>
                                                        )}
                                                    </span>
                                                    <span className="font-mono font-bold text-slate-900">
                                                        {s.pairs === 0 ? 'none' : s.dG.toFixed(1)}
                                                    </span>
                                                </div>
                                                {s.pairs > 0 && s.severity !== 'ok' && (
                                                    <pre className="mt-2 text-[10px] leading-tight text-slate-600 overflow-x-auto font-mono">{s.diagram.join('\n')}</pre>
                                                )}
                                            </div>
                                        ))}
                                        <p className="text-[11px] text-slate-400 leading-relaxed">
                                            Limits follow IDT's guidance: weaker than −9 kcal/mol internally, −5 at the
                                            3′ end, where polymerase can extend a paired terminus. A stacking-energy
                                            screen over contiguous pairing — it does not model loops or bulges the way
                                            mfold does, so treat it as a flag, not a prediction.
                                        </p>
                                    </div>
                                )}

                                {analysisTmDiff > 5 && (
                                    <div className="flex items-start p-3 bg-amber-50 text-amber-800 rounded-lg text-sm border border-amber-100">
                                        <AlertCircle size={16} className="mr-2 mt-0.5 flex-shrink-0" />
                                        <p>High ΔTm ({'>'}5°C)</p>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="h-full flex flex-col items-center justify-center text-slate-400">
                                <Dna size={48} strokeWidth={1} className="mb-4 opacity-50" />
                                <p>Enter sequences to analyze</p>
                            </div>
                        )}
                    </Card>
                </div>
            </div>
        </div>
    );
};

// Sub-components
// Class names must be written out in full: Tailwind cannot see interpolated strings.
const TM_COLOR: Record<'blue' | 'indigo', string> = {
    blue: 'text-blue-600',
    indigo: 'text-indigo-600',
};

const PrimerBadge: React.FC<{ p: PrimerResult, color?: 'blue' | 'indigo' }> = ({ p, color = 'blue' }) => (
    <div className="bg-white p-3 rounded-xl border border-slate-200 text-xs grid grid-cols-3 gap-2 mt-2">
        <div>
            <span className="text-slate-400 block uppercase text-[10px] font-bold">Length</span>
            <span className="font-bold text-slate-700">{p.length} bp</span>
        </div>
        <div>
            <span className="text-slate-400 block uppercase text-[10px] font-bold">GC%</span>
            <span className={`font-bold ${p.gc < 40 || p.gc > 60 ? 'text-orange-500' : 'text-slate-700'}`}>{p.gc.toFixed(1)}%</span>
        </div>
        <div>
            <span className="text-slate-400 block uppercase text-[10px] font-bold">Tm (NN)</span>
            <span className={`font-bold ${TM_COLOR[color]}`}>{p.tmNN.toFixed(1)}°C</span>
        </div>
    </div>
);

const ErrorMsg: React.FC<{ msg: string }> = ({ msg }) => (
    <div className="mt-2 text-red-500 text-xs flex items-center bg-red-50 p-2 rounded-lg"><XCircle size={12} className="mr-1" /> {msg}</div>
);

export default PrimerAnalysis;