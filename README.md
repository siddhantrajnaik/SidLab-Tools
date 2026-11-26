# Sidlab Tools

Laboratory calculators that run entirely in the browser. React 18, TypeScript, Vite and
Tailwind; no backend. Installable as a PWA and usable offline.

Live site: https://siddhantrajnaik.github.io/SidLab-Tools/

## Tools

Each tool is one page in `pages/`, routed in `App.tsx` (HashRouter, so `#/dilution` etc.).

**Solutions and chemistry**
- Dilution (`/dilution`) — C1V1 = C2V2 with unit conversion
- Molarity and normality (`/molarity`) — mass from molecular weight and concentration
- Percent solution (`/percent`) — w/v, v/v, w/w with density correction
- Molecular weight (`/molweight`) — MW from a chemical formula, mass to weigh out
- pH (`/ph`) — strong acids, weak acids and buffers
- Buffer selector (`/buffers`) — buffer for a target pH, recipe, temperature shift of pKa
- Logarithm (`/log`) — log, ln, antilog, pH/pKa conversions
- Oops (`/oops`) — correcting weighing/volume errors, concentration, pH and MOI mistakes

**DNA, RNA and PCR**
- Primer analysis (`/primers`) — nearest-neighbour Tm, GC%, annealing temperature, dimer and hairpin screen
- Nucleic acid quantification (`/nucleic`) — concentration and purity from absorbance
- Oligo resuspension (`/oligo`) — ε260, OD / nmol / µg, buffer volume
- Copy number (`/copynumber`) — copies ↔ mass, dilution series for qPCR standards
- qPCR analysis (`/qpcr`) — standard-curve efficiency with a confidence interval, Pfaffl, 2^-ΔΔCq
- Restriction site finder (`/restriction`) — cut sites on both strands, digestion fragments
- Ligation (`/ligation`) — insert amount for an insert:vector molar ratio
- Sequence toolkit (`/seqtools`) — reverse complement, translation
- FASTA cleaner (`/fasta`) — strip numbering and whitespace, validate sequences
- Agarose gel (`/agarose`) — gel percentage by fragment size, recipe, dye migration
- Transformation efficiency (`/transformation`) — cfu/µg from a colony count

**Proteins and enzymes**
- Protein concentration (`/protein`) — A280 via Beer-Lambert
- Protein properties (`/proteinprops`) — MW, pI, extinction coefficient, GRAVY from a sequence
- SDS-PAGE (`/sds`) — resolving and stacking gel recipes (Laemmli)
- Enzyme kinetics (`/kinetics`) — Km and Vmax by nonlinear Michaelis-Menten fit

**Cells and culture**
- Cell counter (`/cellcount`) — hemocytometer concentration and viability
- Cell seeding (`/seeding`) — seeding volumes, scale-up between vessels, split ratios
- Bacterial growth (`/growth`) — doubling time from OD600, time to target OD, back-dilution
- Antibiotic stocks (`/antibiotics`) — working concentrations, stock recipes, volume to add

**General**
- Centrifuge (`/centrifuge`) — RPM ↔ RCF, converting between rotors
- Radioactive decay (`/decay`) — activity on any date, decay correction
- Lab timer (`/timer`) — stopwatch with laps, countdown, interval timer
- Protocols (`/protocols`) — printable PCR master mix and western blot lysis buffer protocols with adjustable volumes
- AI illustrator (`/ai-image`) — diagram generation via Google Gemini, using the visitor's own API key

## Development

Requires Node.js 18 or later.

```
npm install
npm run dev      # Vite dev server
npm test         # vitest run; must pass before pushing
npm run build    # tsc && vite build; a type error fails the build
```

## Calculations

All maths lives in `lib/` as pure TypeScript modules with no React; pages only handle UI and
call into `lib/`. Each module has a `*.test.ts` that asserts values from a primary source
(manufacturer protocols, the original papers, NIST/CIAAW, standards bodies), and the source is
cited in a comment next to the constant. When changing a calculation, find the primary source,
write the failing test first, then change the code. See `CLAUDE.md` for the details and the
history of bugs this has caught.

## Deployment

Pushing to `main` runs `.github/workflows/deploy.yml`: `npm test`, then `npm run build`, then
publish to GitHub Pages (served from GitHub Actions, not a branch). There is no manual deploy
step.

`vite.config.ts` sets `base: './'` so assets resolve under the `/SidLab-Tools/` subpath; do not
use absolute asset paths. The PWA uses `registerType: 'autoUpdate'` so installed copies pick up
fixes without a prompt.

## Storage

There are no cookies and no server. `localStorage` holds the last inputs of the Dilution and
Molarity calculators, whether the storage notice was accepted, and the visitor's own Gemini API key if they
use the AI illustrator. Never put an API key in a `VITE_*` variable; Vite inlines those into
the public bundle.
