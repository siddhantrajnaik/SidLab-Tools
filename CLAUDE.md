# Sidlab Tools

A client-side suite of laboratory calculators. React 18 + TypeScript + Vite + Tailwind,
deployed to GitHub Pages at https://siddhantrajnaik.github.io/SidLab-Tools/.

## The one thing that matters

**The formulas are the product.** A calculator that renders beautifully and returns the
wrong number is worse than no calculator, because people trust it and pipette against it.

Before changing any calculation:

1. **Find the primary source.** A manufacturer's protocol, the original paper, a
   standards body. Not an SEO calculator site — several of those contradict each other
   and at least one contradicted NEB's own protocol during an earlier audit.
2. **Write the test first**, asserting the published reference value, not whatever the
   code currently returns.
3. **Cite the source in a comment** next to the constant, so the next person can check it
   without redoing the search.

Bugs found this way so far: primer Tm reading ~12 °C low (no Mg²⁺ term), Q5 annealing
3 °C off, SDS-PAGE APS and TEMED at twice Bio-Rad's published amounts, `log₁₀(1)`
rendering a blank panel, the PCR master mix ignoring its own reaction-volume input,
a very dilute strong acid coming out basic because the pH calculator ignored the H⁺
already in the water, lithium's atomic weight 0.4% high, "MgCl2 6H2O" parsed as MgCl26
(964 g/mol), 0.0123 displayed as "0.01", a unit change relabelling a result instead of
converting it, and an "Undetermined" qPCR well shifting every later Cq up a row.

**Fit in scaled units, and never average in a zero that is not a measurement.** The
standard-curve solver rejected valid standards entered in mg/mL because its singularity test
was absolute; a plaque dilution with no plaques halved a stock titer when averaged in.
Pasted text that is ambiguous ("0,115", "0.69 1:10") is reported as skipped, never guessed.

**A vendor's annealing rule belongs to the vendor's Tm calculator.** Taq's Tm − 5 is applied
to a Tm without the Mg²⁺ term, which is how NEB computes it; applied to the Mg²⁺-adjusted
Tm it read 5 °C high. Thermo's Phusion rule is stated for its own "modified Breslauer"
calculator, whose modifications are unpublished, so the page gives no Phusion Ta rather
than one 4–8 °C low.

**Pasted columns are parsed row by row** (`parseCells`/`pairCells` in `lib/qpcr.ts`): a
non-numeric cell is a gap that drops its own row, never a reason to shift the rest up.

Two tables of the same constants will drift. The pH calculator kept its own buffer pKa
list and disagreed with the Buffer Selector by 0.08 for HEPES; both now read from
`lib/buffers.ts`.

**Where a table is generated, check the generating rule, not just a few rows.** The
element table took the midpoint of the interval NIST publishes for elements of variable
isotopic composition. That reproduces the accepted value for most of them and fails for
lithium, whose commercial material is isotopically depleted — 6.9675 against an accepted
6.94. The eighteen spot-checks in the test did not include lithium. Interval elements now
use CIAAW's conventional values, and the test asserts all fifteen exactly.

**Popular rules are often misattributed.** "MIQE requires 90–110% efficiency and
R² > 0.98" appears on many sites; MIQE 2.0 (Bustin et al., Clin Chem 2025) endorses
neither, and asks for a confidence interval on the efficiency instead. Read the guideline
itself before encoding a threshold as pass/fail. Likewise a 100 mm dish has 56.7 cm² of
growth area, not the 78.5 cm² that π × 5² gives — 100 mm is the outer diameter.

Where reputable sources disagree — agarose separation ranges, the tetracycline solvent —
keep each source's value and show both. Averaging them invents a number nobody published.

Independent implementations are the cheapest way to check a whole table at once. Biopython
implements the same published methods for Tm, restriction digestion and protein
properties, and `molmass` for formula weights; comparing against them across a few hundred
generated cases found the lithium error and cleared everything else. Mutation-test the
comparison first — break a constant on purpose and confirm the check fails — or a clean
result means nothing.

## Layout

```
lib/            pure, tested calculation modules — no React
  labmath.ts    centrifugation, gels, Beer-Lambert, A260, ligation, solutions, pH
  tm.ts         nearest-neighbour thermodynamics, salt correction, annealing rules
  dimer.ts      self-dimer, cross-dimer, hairpin screening
  restriction.ts enzyme table (from REBASE), both-strand site finding, digestion
  sequence.ts   cleaning, complement, genetic code, translation, average MWs
  formula.ts    CIAAW/NIST atomic weights, formula parsing (nesting, hydrates), mass percent
  protein.ts    residue masses derived from formula.ts, pI, extinction coefficient, GRAVY
  buffers.ts    NIST ionization thermodynamics; pKa at any temperature, recipes
  qpcr.ts       standard-curve regression with a CI on efficiency, Pfaffl, 2^-ΔΔCq
  culture.ts    vessel growth areas (Thermo Gibco), seeding, scale-up, split ratios
  oligo.ts      nearest-neighbour ε260 (TriLink table), OD/nmol/µg, resuspension
  media.ts      antibiotic stocks (Addgene, Gold Biotechnology), selection agents
  growth.ts     OD600 growth rate, doubling time, time-to-OD, back-dilution
  agarose.ts    separation ranges per source (Sambrook 2012, Ausubel 1995), dye sizes
  copynumber.ts copies <-> mass (exact N_A), dilution series for qPCR standards
  decay.ts      DDEP half-lives, decay and decay-correction, dates
  transformation.ts  cfu/µg, checked against NEB's and Thermo's worked examples
  kinetics.ts   Michaelis-Menten nonlinear fit with SEs (matches SciPy), Lineweaver-Burk
  gibson.ts digest.ts   NEB HiFi assembly amounts; restriction-digest volumes and glycerol check
  titer.ts tcid50.ts ic50.ts   plaque titer and MOI; Reed-Muench / Spearman-Kärber; 4PL fit
  ammsulfate.ts stdcurve.ts gelload.ts   Wingfield saturation equation; Bradford/BCA fit; lane loading
  serial.ts liquidstock.ts ionic.ts   serial dilutions; molarity of liquid reagents; Davies ionic strength
  power.ts zfactor.ts lod.ts   t-test sample size (exact noncentral t); Z′; ICH Q2 LOD/LOQ
  *.test.ts     vitest, asserting published reference values
pages/          one component per tool; UI only, imports the maths from lib/
components/     UI.tsx (Card/Input/Button/Select), ToolArt.tsx, ScienceIcons.tsx, Layout
```

**Calculations belong in `lib/`, not in a page.** They were originally inline in the
`.tsx` files, which is precisely why none of them could be tested. If you add a
calculator, put the maths in `lib/` with tests and let the page call it.

## Commands

```
npm run dev      # vite dev server
npm test         # vitest run — must pass before pushing
npm run build    # tsc && vite build; a type error fails the build
```

## Deployment

Pushing to `main` triggers `.github/workflows/deploy.yml`, which runs `npm test`, then
`npm run build`, then publishes to Pages. There is no manual deploy step — the old
`npm run deploy` was removed after the live site drifted six months behind `main`.

Pages is served from GitHub Actions, not from a branch. `vite.config.ts` sets
`base: './'` so relative asset paths work under the `/SidLab-Tools/` subpath; do not
hardcode absolute paths like `/branding/logo.png` (that exact bug 404'd in production).

## PWA

The app is installable and works offline via `vite-plugin-pwa`. Two deliberate choices:

- `registerType: 'autoUpdate'` — no "update available" prompt. Given the formula bugs
  above, nobody should be stranded on a cached build with wrong maths.
- `start_url` and `scope` are relative (`'.'`) so it installs correctly from the project
  subpath as well as a domain root.

`globPatterns` deliberately excludes the manifest and its icons, because the plugin
precaches those itself; globbing them too produced 16 precache entries for 10 files.

## Conventions

- Number inputs keep `''` as a distinct empty state rather than coercing to `0`, so a
  cleared field stays cleared and decimals can be typed. `safeNum` converts at use.
- Calculators show their equation and inputs alongside the result — the working is part
  of the output, so a user can check it.
- Tool card artwork lives in `ToolArt.tsx`, drawn to read at 64 px with colours passed in
  as props; the home page shows them only for a tool without a photo.
- Home-page photos are `public/tools/<id>.webp` (480×300), from Wikimedia Commons under free
  licences. Every one must have an entry in `components/imageCredits.ts` (author, licence,
  source), which the Image credits page lists — CC BY and BY-SA require that attribution.
- Never let CSS `uppercase` touch a unit or a Greek symbol. µ uppercases to Greek capital
  Mu, which renders as "M": a "Copies/µL" header displayed as "COPIES/ML", a thousandfold
  misreading. μ, ε and Cq suffer the same way. Wrap them in `<span className="normal-case">`.
- Tailwind classes must be written out in full. Interpolated names like
  `` `text-${color}-600` `` are invisible to the compiler and silently produce no style.

## Secrets

There is no server, so there is nowhere to keep one. Never put an API key in a `VITE_*`
variable: Vite inlines those into the public bundle at build time and anyone can read
them. The AI Illustrator asks each visitor for their own Google AI Studio key and keeps
it in their `localStorage`. If a shared key is ever genuinely needed, it has to go behind
a proxy the site calls, not into the bundle.

## Known gaps

- Each tool page is a lazy-loaded chunk (`React.lazy` in `App.tsx`), so the entry bundle is
  ~220 KB and a tool's code loads when its route is first opened; the Dashboard stays eager.
  The PWA still precaches every chunk, so offline use is unaffected.
- The primer designer's dimer screen is a stacking-energy heuristic over contiguous
  pairing; it does not model bulges, internal loops, or hairpin loop entropy the way
  mfold does.
- The Protocols page ships only two protocols.
- No Phusion annealing temperature (see above); the user is pointed to Thermo's or NEB's calculator.
