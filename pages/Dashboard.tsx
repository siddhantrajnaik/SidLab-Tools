import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { DilutionArt, MolarityArt, PercentArt, PhArt, ProteinArt, ProtocolsArt, OopsArt, PrimerArt, GelArt, CellArt, LogArt, TimerArt, FastaArt, ScissorsArt, IllustratorArt, CentrifugeArt, NucleicArt, LigationArt, SeqArt, MolWeightArt, ProteinPropsArt, BufferArt, QpcrArt, SeedingArt, OligoArt, AntibioticArt, GrowthArt, AgaroseArt, CopyNumberArt, DecayArt, TransformationArt, KineticsArt } from '../components/ToolArt';
import type { ArtProps } from '../components/ToolArt';
import { IMAGE_CREDITS } from '../components/imageCredits';

// Tools with a photo in public/tools/<id>.webp (credited on the Image credits page).
const PHOTO = new Set(IMAGE_CREDITS.map(c => c.id));

interface Tool {
  id: string;
  title: string;
  description: string;
  path: string;
  art: React.FC<ArtProps>;            // full-colour illustration shown on the card
  color: 'blue' | 'emerald' | 'purple' | 'pink' | 'indigo' | 'orange' | 'red' | 'cyan' | 'teal' | 'lime' | 'violet' | 'slate';
  keywords: string[];
}

const TOOLS: Tool[] = [
  {
    id: 'goldengate', title: 'Golden Gate assembly set-up', description: 'pmol and volumes for a reaction',
    path: '/goldengate', art: LigationArt, color: 'indigo',
    keywords: ['golden gate', 'nebridge', 'bsai', 'bsmbi', 'assembly', 'pggaselect', 'pmol', 'molar ratio', 'type iis', 'cloning']
  },
  {
    id: 'transfection', title: 'Transfection set-up', description: 'Scale a reagent table per well',
    path: '/transfection', art: SeedingArt, color: 'pink',
    keywords: ['transfection', 'lipofectamine 3000', 'opti-mem', 'p3000', 'plasmid', 'lipofection', 'well plate', 'reagent', 'thermo']
  },
  {
    id: 'osmolarity', title: 'Osmolarity', description: 'Ideal osmolarity from solutes',
    path: '/osmolarity', art: PhArt, color: 'teal',
    keywords: ['osmolarity', 'osmolality', 'vant hoff', 'osmotic coefficient', 'dissociation', 'saline', 'tonicity', 'mosm']
  },
  {
    id: 'outlier', title: 'Outlier test (Grubbs / Dixon)', description: 'Flag a suspect replicate',
    path: '/outlier', art: QpcrArt, color: 'slate',
    keywords: ['outlier', 'grubbs', 'dixon q', 'replicate', 'reject', 'suspect value', 'standard deviation', 'significance']
  },
  {
    id: 'gibson', title: 'HiFi / Gibson assembly set-up', description: 'pmol, ng and µL per fragment',
    path: '/gibson', art: LigationArt, color: 'indigo',
    keywords: ['gibson', 'nebuilder', 'hifi', 'assembly', 'pmol', 'fragment', 'vector', 'insert', 'overlap', 'cloning']
  },
  {
    id: 'digest', title: 'Restriction digest set-up', description: 'Enzyme, buffer, DNA and glycerol check',
    path: '/digest', art: ScissorsArt, color: 'pink',
    keywords: ['restriction', 'digest', 'enzyme', 'units', 'glycerol', 'star activity', 'nebuffer', '10x buffer', 'volumes']
  },
  {
    id: 'serial', title: 'Serial dilution', description: 'Fixed-fold series in any unit',
    path: '/serial', art: DilutionArt, color: 'blue',
    keywords: ['serial dilution', 'dilution series', 'fold', 'log dilution', 'half-log', 'transfer volume', 'diluent', 'standards', 'titration']
  },
  {
    id: 'liquidstock', title: 'Liquid reagent stock', description: 'Molarity of a liquid; mL for 1 M',
    path: '/liquidstock', art: MolarityArt, color: 'emerald',
    keywords: ['stock solution', 'concentrated acid', 'hcl 37%', 'density', 'percent purity', 'w/w to molarity', 'molality', 'ml per litre', 'acetic acid']
  },
  {
    id: 'ionic', title: 'Ionic strength', description: 'Ionic strength and Davies activity',
    path: '/ionic', art: PhArt, color: 'teal',
    keywords: ['ionic strength', 'activity coefficient', 'davies', 'debye-huckel']
  },
  {
    id: 'ammsulfate', title: 'Ammonium sulfate precipitation', description: 'Solid (NH₄)₂SO₄ for % saturation',
    path: '/ammsulfate', art: ProteinArt, color: 'orange',
    keywords: ['ammonium sulfate', 'salting out', 'precipitation', 'saturation', 'protein purification', 'fractionation']
  },
  {
    id: 'stdcurve', title: 'Standard curve', description: 'Bradford/BCA fit and unknowns',
    path: '/stdcurve', art: ProteinPropsArt, color: 'blue',
    keywords: ['standard curve', 'bradford', 'bca', 'bsa standards', 'absorbance', 'linear regression', 'quadratic fit', 'r2', 'protein assay', 'interpolation']
  },
  {
    id: 'gelload', title: 'Gel loading', description: 'Sample, buffer and water per lane',
    path: '/gelload', art: GelArt, color: 'red',
    keywords: ['gel loading', 'western blot', 'sds-page', 'laemmli', 'sample buffer', 'µg per lane', '4x', '2x', '5x', 'equal loading', 'normalisation']
  },
  {
    id: 'titer', title: 'Viral titer and MOI', description: 'PFU/mL and virus volume for MOI',
    path: '/titer', art: CellArt, color: 'lime',
    keywords: ['plaque assay', 'pfu', 'viral titer', 'moi', 'multiplicity of infection', 'virus volume', 'infection', 'plaque forming units']
  },
  {
    id: 'tcid50', title: 'TCID50 titration', description: 'Reed-Muench / Spearman-Kärber',
    path: '/tcid50', art: TransformationArt, color: 'cyan',
    keywords: ['tcid50', 'reed-muench', 'spearman-karber', 'endpoint dilution', 'virus titration', 'ld50', '50% endpoint', 'infectious dose']
  },
  {
    id: 'ic50', title: 'IC50 dose-response', description: 'IC50/EC50 from a 4-parameter fit',
    path: '/ic50', art: KineticsArt, color: 'purple',
    keywords: ['ic50', 'ec50', 'dose response', 'four parameter logistic', '4pl', 'hill slope', 'curve fit', 'inhibition', 'potency']
  },
  {
    id: 'power', title: 'Sample size and power', description: 'Replicates per group, t-test',
    path: '/power', art: LogArt, color: 'slate',
    keywords: ['power', 'sample size', 't-test', 'effect size', 'cohen', 'replicates', 'n per group', 'noncentral t']
  },
  {
    id: 'zfactor', title: 'Z′-factor and replicate statistics', description: 'Z′, S/B, mean, SD, SEM, CV',
    path: '/zfactor', art: QpcrArt, color: 'violet',
    keywords: ['z-factor', 'z prime', 'plate assay', 'hts', 'signal to background', 'cv', 'sem', 'standard deviation', 'controls', 'assay quality']
  },
  {
    id: 'lod', title: 'Detection and quantitation limit', description: 'LOD and LOQ from a curve (ICH)',
    path: '/lod', art: LogArt, color: 'indigo',
    keywords: ['lod', 'loq', 'limit of detection', 'limit of quantitation', 'ich q2', 'calibration curve', 'validation', 'sensitivity']
  },
  {
    id: 'copynumber', title: 'Copy number', description: 'Copies ↔ ng & qPCR standards',
    path: '/copynumber', art: CopyNumberArt, color: 'violet',
    keywords: ['copy number', 'copies', 'qpcr standard', 'standard curve', 'plasmid', 'avogadro', 'ng to copies', 'serial dilution', 'gene copies']
  },
  {
    id: 'decay', title: 'Radioactive decay', description: 'Activity on any date',
    path: '/decay', art: DecayArt, color: 'lime',
    keywords: ['radioactive', 'decay', 'half-life', 'isotope', '32p', '35s', '125i', 'tritium', 'activity', 'mci', 'mbq', 'radiolabel']
  },
  {
    id: 'transformation', title: 'Transformation efficiency', description: 'Colonies to cfu/µg',
    path: '/transformation', art: TransformationArt, color: 'cyan',
    keywords: ['transformation', 'efficiency', 'competent cells', 'cfu', 'colonies', 'puc19', 'electroporation', 'heat shock']
  },
  {
    id: 'kinetics', title: 'Enzyme kinetics', description: 'Km & Vmax by nonlinear fit',
    path: '/kinetics', art: KineticsArt, color: 'purple',
    keywords: ['enzyme', 'kinetics', 'michaelis menten', 'km', 'vmax', 'lineweaver burk', 'substrate', 'rate', 'kcat']
  },
  {
    id: 'qpcr', title: 'qPCR analysis', description: 'Efficiency, Pfaffl & ΔΔCq',
    path: '/qpcr', art: QpcrArt, color: 'violet',
    keywords: ['qpcr', 'real-time pcr', 'rt-qpcr', 'efficiency', 'standard curve', 'ddct', 'delta delta ct', 'cq', 'ct', 'pfaffl', 'fold change', 'gene expression', 'miqe']
  },
  {
    id: 'seeding', title: 'Cell seeding', description: 'Seeding, scale-up & split ratios',
    path: '/seeding', art: SeedingArt, color: 'pink',
    keywords: ['cell culture', 'seeding', 'plate', 'well', 'flask', 'dish', 'confluency', 'split', 'passage', 'density', 't75', '96 well', 'tissue culture']
  },
  {
    id: 'oligo', title: 'Oligo resuspension', description: 'nmol, OD, µg & buffer volume',
    path: '/oligo', art: OligoArt, color: 'indigo',
    keywords: ['oligo', 'primer', 'resuspend', 'resuspension', 'nmol', 'od260', 'extinction coefficient', '100 um', 'stock', 'te buffer', 'idt']
  },
  {
    id: 'antibiotics', title: 'Antibiotic stocks', description: 'Working conc. & how much to add',
    path: '/antibiotics', art: AntibioticArt, color: 'cyan',
    keywords: ['antibiotic', 'ampicillin', 'kanamycin', 'chloramphenicol', 'carbenicillin', 'tetracycline', 'spectinomycin', 'selection', 'puromycin', 'stock', 'plates', 'lb']
  },
  {
    id: 'growth', title: 'Bacterial growth', description: 'Doubling time & back-dilution',
    path: '/growth', art: GrowthArt, color: 'lime',
    keywords: ['od600', 'growth', 'doubling time', 'growth rate', 'e. coli', 'culture', 'induction', 'back dilution', 'overnight', 'cells per ml']
  },
  {
    id: 'agarose', title: 'Agarose gel', description: 'Gel %, recipe & dye positions',
    path: '/agarose', art: AgaroseArt, color: 'orange',
    keywords: ['agarose', 'gel', 'electrophoresis', 'percentage', 'tae', 'tbe', 'bromophenol blue', 'xylene cyanol', 'fragment size', 'dna gel', 'resolution']
  },
  {
    id: 'buffers',
    title: 'Buffer selector',
    description: 'Pick a buffer, recipe & temp shift',
    path: '/buffers',
    art: BufferArt,
    color: 'teal',
    keywords: ['buffer', 'pka', 'tris', 'hepes', 'mops', 'mes', 'pipes', 'phosphate', 'good', 'henderson', 'hasselbalch', 'temperature', 'recipe', 'titrate']
  },
  {
    id: 'proteinprops',
    title: 'Protein properties',
    description: 'MW, pI & extinction coefficient',
    path: '/proteinprops',
    art: ProteinPropsArt,
    color: 'orange',
    keywords: ['protein', 'pi', 'isoelectric', 'extinction coefficient', 'a280', 'epsilon', 'molecular weight', 'gravy', 'hydropathy', 'amino acid', 'protparam']
  },
  {
    id: 'molweight',
    title: 'Molecular weight',
    description: 'MW from a chemical formula',
    path: '/molweight',
    art: MolWeightArt,
    color: 'red',
    keywords: ['molecular weight', 'molar mass', 'formula', 'mw', 'weigh', 'reagent', 'hydrate', 'atomic weight', 'element', 'composition']
  },
  {
    id: 'centrifuge',
    title: 'Centrifuge speed and force',
    description: 'RCF \u2194 RPM for any rotor',
    path: '/centrifuge',
    art: CentrifugeArt,
    color: 'orange',
    keywords: ['centrifuge', 'rcf', 'rpm', 'g force', 'spin', 'rotor', 'radius', 'relative centrifugal force']
  },
  {
    id: 'nucleic',
    title: 'DNA and RNA quantification',
    description: 'A260 concentration & purity',
    path: '/nucleic',
    art: NucleicArt,
    color: 'teal',
    keywords: ['dna', 'rna', 'nanodrop', 'a260', 'a280', 'a230', 'concentration', 'purity', 'quantification', 'nucleic', 'spectrophotometer']
  },
  {
    id: 'ligation',
    title: 'Ligation',
    description: 'Insert : vector molar ratio',
    path: '/ligation',
    art: LigationArt,
    color: 'indigo',
    keywords: ['ligation', 'cloning', 'insert', 'vector', 'molar ratio', 'ligase', 'pmol', 'plasmid']
  },
  {
    id: 'seqtools',
    title: 'Sequence toolkit',
    description: 'Reverse complement & translate',
    path: '/seqtools',
    art: SeqArt,
    color: 'purple',
    keywords: ['reverse complement', 'translate', 'translation', 'protein', 'orf', 'codon', 'sequence', 'gc content', 'dna']
  },
  {
    id: 'dilution',
    title: 'Dilution',
    description: 'C1V1 = C2V2',
    path: '/dilution',
    art: DilutionArt,
    color: 'blue',
    keywords: ['dilution', 'concentration', 'c1v1', 'stock', 'solution', 'volume']
  },
  {
    id: 'molarity',
    title: 'Molarity and normality',
    description: 'Mass from MW & Conc',
    path: '/molarity',
    art: MolarityArt,
    color: 'emerald',
    keywords: ['molarity', 'mass', 'molecular weight', 'mw', 'concentration', 'mole']
  },
  {
    id: 'ai-image',
    title: 'AI Illustrator',
    description: 'Scientific diagram generator',
    path: '/ai-image',
    art: IllustratorArt,
    color: 'violet',
    keywords: ['ai', 'image', 'generator', 'gemini', 'diagram', 'drawing']
  },
  {
    id: 'restriction',
    title: 'Restriction sites',
    description: 'Find cut sites & fragments',
    path: '/restriction',
    art: ScissorsArt,
    color: 'pink',
    keywords: ['restriction', 'enzyme', 'digest', 'cut', 'fragment', 'cloning', 'plasmid']
  },
  {
    id: 'fasta',
    title: 'FASTA cleaner',
    description: 'Format & validate sequences',
    path: '/fasta',
    art: FastaArt,
    color: 'slate',
    keywords: ['fasta', 'dna', 'protein', 'sequence', 'format', 'clean', 'wrap']
  },
  {
    id: 'timer',
    title: 'Lab timer',
    description: 'Stopwatch, Interval & Timer',
    path: '/timer',
    art: TimerArt,
    color: 'cyan',
    keywords: ['timer', 'stopwatch', 'countdown', 'interval', 'clock', 'time']
  },
  {
    id: 'log',
    title: 'Logarithms',
    description: 'Log, Ln, Antilog & pKa',
    path: '/log',
    art: LogArt,
    color: 'violet',
    keywords: ['log', 'ln', 'exponent', 'pka', 'ph', 'math', 'kinetics']
  },
  {
    id: 'cellcount',
    title: 'Cell count',
    description: 'Hemocytometer & Viability',
    path: '/cellcount',
    art: CellArt,
    color: 'lime',
    keywords: ['cell', 'count', 'hemocytometer', 'neubauer', 'viability', 'trypan', 'titer']
  },
  {
    id: 'sds',
    title: 'SDS-PAGE gel',
    description: 'Acrylamide gel recipes',
    path: '/sds',
    art: GelArt,
    color: 'teal',
    keywords: ['sds', 'page', 'gel', 'electrophoresis', 'western', 'blot', 'acrylamide']
  },
  {
    id: 'primers',
    title: 'Primer designer',
    description: 'Tm, GC%, and PCR Ta',
    path: '/primers',
    art: PrimerArt,
    color: 'cyan',
    keywords: ['primer', 'pcr', 'tm', 'melting', 'dna', 'sequence', 'annealing']
  },
  {
    id: 'percent',
    title: 'Percent solutions',
    description: 'w/v, v/v, w/w & density',
    path: '/percent',
    art: PercentArt,
    color: 'orange',
    keywords: ['percent', 'mass', 'volume', 'density', 'w/v', 'solution']
  },
  {
    id: 'ph',
    title: 'pH',
    description: 'Acids, bases & buffers',
    path: '/ph',
    art: PhArt,
    color: 'pink',
    keywords: ['ph', 'buffer', 'acid', 'base', 'henderson', 'pka']
  },
  {
    id: 'protein',
    title: 'Protein concentration',
    description: 'A280 Beer-Lambert Law',
    path: '/protein',
    art: ProteinArt,
    color: 'indigo',
    keywords: ['protein', 'absorbance', 'a280', 'beer-lambert', 'extinction', 'uv']
  },
  {
    id: 'oops',
    title: 'Fix a mistake',
    description: 'Fix mistake & error analysis',
    path: '/oops',
    art: OopsArt,
    color: 'red',
    keywords: ['mistake', 'error', 'correction', 'fix', 'salvage', 'moi', 'seeding', 'overshoot']
  },
  {
    id: 'protocols',
    title: 'Protocols',
    description: 'PCR master mix & lysis buffer, scaled',
    path: '/protocols',
    art: ProtocolsArt,
    color: 'purple',
    keywords: ['protocol', 'pcr', 'buffer', 'western', 'steps', 'procedure', 'mix']
  }
];

// Accent/tint pairs handed to the card artwork. These mirror the Tailwind 500 and 100
// shades of each COLOR_MAP entry, spelled out because they are SVG fill/stroke values
// rather than class names.
const ART_PALETTE: Record<string, { accent: string; tint: string }> = {
  blue:    { accent: '#3b82f6', tint: '#dbeafe' },
  emerald: { accent: '#10b981', tint: '#d1fae5' },
  purple:  { accent: '#a855f7', tint: '#f3e8ff' },
  pink:    { accent: '#ec4899', tint: '#fce7f3' },
  indigo:  { accent: '#6366f1', tint: '#e0e7ff' },
  orange:  { accent: '#f97316', tint: '#ffedd5' },
  red:     { accent: '#ef4444', tint: '#fee2e2' },
  cyan:    { accent: '#06b6d4', tint: '#cffafe' },
  teal:    { accent: '#14b8a6', tint: '#ccfbf1' },
  lime:    { accent: '#84cc16', tint: '#ecfccb' },
  violet:  { accent: '#8b5cf6', tint: '#ede9fe' },
  slate:   { accent: '#64748b', tint: '#e2e8f0' },
};

// Grouped by what you are doing at the bench. Every tool id appears exactly once.
const GROUPS: { title: string; ids: string[] }[] = [
  { title: 'Solutions and buffers', ids: ['molarity', 'dilution', 'percent', 'molweight', 'buffers', 'ph', 'antibiotics', 'oops', 'serial', 'liquidstock', 'ionic', 'osmolarity'] },
  { title: 'DNA, RNA and PCR', ids: ['primers', 'qpcr', 'nucleic', 'oligo', 'copynumber', 'ligation', 'restriction', 'seqtools', 'fasta', 'gibson', 'digest', 'goldengate'] },
  { title: 'Proteins and gels', ids: ['protein', 'proteinprops', 'sds', 'agarose', 'ammsulfate', 'stdcurve', 'gelload'] },
  { title: 'Cells and bacteria', ids: ['cellcount', 'seeding', 'growth', 'transformation', 'titer', 'tcid50', 'ic50', 'transfection'] },
  { title: 'Analysis and general', ids: ['kinetics', 'log', 'decay', 'centrifuge', 'timer', 'protocols', 'ai-image', 'power', 'zfactor', 'lod', 'outlier'] },
];

const COLOR_MAP = {
  blue: {
    bg: 'bg-blue-50',
    hoverBg: 'group-hover:bg-blue-100/50',
    iconText: 'text-blue-600',
    iconMain: 'text-blue-500',
    titleHover: 'group-hover:text-blue-600'
  },
  emerald: {
    bg: 'bg-emerald-50',
    hoverBg: 'group-hover:bg-emerald-100/50',
    iconText: 'text-emerald-600',
    iconMain: 'text-emerald-500',
    titleHover: 'group-hover:text-emerald-600'
  },
  purple: {
    bg: 'bg-purple-50',
    hoverBg: 'group-hover:bg-purple-100/50',
    iconText: 'text-purple-600',
    iconMain: 'text-purple-500',
    titleHover: 'group-hover:text-purple-600'
  },
  pink: {
    bg: 'bg-pink-50',
    hoverBg: 'group-hover:bg-pink-100/50',
    iconText: 'text-pink-600',
    iconMain: 'text-pink-500',
    titleHover: 'group-hover:text-pink-600'
  },
  indigo: {
    bg: 'bg-indigo-50',
    hoverBg: 'group-hover:bg-indigo-100/50',
    iconText: 'text-indigo-600',
    iconMain: 'text-indigo-500',
    titleHover: 'group-hover:text-indigo-600'
  },
  orange: {
    bg: 'bg-orange-50',
    hoverBg: 'group-hover:bg-orange-100/50',
    iconText: 'text-orange-600',
    iconMain: 'text-orange-500',
    titleHover: 'group-hover:text-orange-600'
  },
  red: {
    bg: 'bg-red-50',
    hoverBg: 'group-hover:bg-red-100/50',
    iconText: 'text-red-600',
    iconMain: 'text-red-500',
    titleHover: 'group-hover:text-red-600'
  },
  cyan: {
    bg: 'bg-cyan-50',
    hoverBg: 'group-hover:bg-cyan-100/50',
    iconText: 'text-cyan-600',
    iconMain: 'text-cyan-500',
    titleHover: 'group-hover:text-cyan-600'
  },
  teal: {
    bg: 'bg-teal-50',
    hoverBg: 'group-hover:bg-teal-100/50',
    iconText: 'text-teal-600',
    iconMain: 'text-teal-500',
    titleHover: 'group-hover:text-teal-600'
  },
  lime: {
    bg: 'bg-lime-50',
    hoverBg: 'group-hover:bg-lime-100/50',
    iconText: 'text-lime-600',
    iconMain: 'text-lime-500',
    titleHover: 'group-hover:text-lime-600'
  },
  violet: {
    bg: 'bg-violet-50',
    hoverBg: 'group-hover:bg-violet-100/50',
    iconText: 'text-violet-600',
    iconMain: 'text-violet-500',
    titleHover: 'group-hover:text-violet-600'
  },
  slate: {
    bg: 'bg-slate-50',
    hoverBg: 'group-hover:bg-slate-100/50',
    iconText: 'text-slate-600',
    iconMain: 'text-slate-500',
    titleHover: 'group-hover:text-slate-600'
  }
};

const Dashboard: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchTerm, setSearchTerm] = useState(searchParams.get('q') || '');

  // Sync state with URL if it changes (e.g. from Layout search)
  useEffect(() => {
    setSearchTerm(searchParams.get('q') || '');
  }, [searchParams]);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setSearchTerm(val);
    if (val) {
        setSearchParams({ q: val }, { replace: true });
    } else {
        setSearchParams({}, { replace: true });
    }
  };

  const handleClear = () => {
    setSearchTerm('');
    setSearchParams({});
  };

  const filteredTools = TOOLS.filter(tool => {
    const term = searchTerm.toLowerCase();
    return (
      tool.title.toLowerCase().includes(term) ||
      tool.description.toLowerCase().includes(term) ||
      tool.keywords.some(k => k.toLowerCase().includes(term))
    );
  });

  const groups = GROUPS.map(g => ({
    ...g,
    tools: g.ids.map(id => filteredTools.find(t => t.id === id)).filter((t): t is Tool => !!t),
  })).filter(g => g.tools.length > 0);

  // Photo on top; the drawn artwork stands in for any tool without a photo.
  const card = (tool: Tool) => {
    const colors = COLOR_MAP[tool.color as keyof typeof COLOR_MAP];
    return (
      <Link key={tool.id} to={tool.path}
        className="group block rounded-xl border border-slate-200 bg-white overflow-hidden hover:border-slate-400 transition-colors">
        {PHOTO.has(tool.id) ? (
          <img src={`tools/${tool.id}.webp`} alt="" loading="lazy" width={480} height={300}
            className="w-full aspect-[16/10] object-cover bg-slate-100" />
        ) : (
          <div className={`w-full aspect-[16/10] ${colors.bg} flex items-center justify-center`}>
            <tool.art {...ART_PALETTE[tool.color]} className="h-16 w-16" />
          </div>
        )}
        <div className="p-3">
          <h3 className="font-semibold text-slate-900 group-hover:underline">{tool.title}</h3>
          <p className="text-sm text-slate-500 line-clamp-2">{tool.description}</p>
        </div>
      </Link>
    );
  };

  return (
    <div className="space-y-10">
      <div className="max-w-2xl pt-2">
        <h1 className="text-3xl md:text-4xl font-bold text-slate-900 tracking-tight">Bench maths, worked out</h1>
        <p className="text-slate-600 mt-3 leading-relaxed">
          {TOOLS.length} calculators for dilutions, buffers, primer Tm and gel recipes. Each shows the
          equation it used, and everything runs in your browser, offline.
        </p>
        <div className="relative mt-6 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={handleSearchChange}
            className="block w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder-slate-400 focus:border-pink-500 focus:ring-2 focus:ring-pink-500/20"
            placeholder="Filter tools"
            aria-label="Filter tools"
          />
        </div>
      </div>

      {filteredTools.length === 0 ? (
        <div className="py-12 text-slate-600">
          No tool matches "{searchTerm}".{' '}
          <button onClick={handleClear} className="text-pink-600 hover:underline">Show all</button>
        </div>
      ) : (
        groups.map(g => (
          <section key={g.title}>
            <h2 className="text-sm font-semibold text-slate-900 mb-3">{g.title}</h2>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {g.tools.map(card)}
            </div>
          </section>
        ))
      )}
    </div>
  );
};

export default Dashboard;