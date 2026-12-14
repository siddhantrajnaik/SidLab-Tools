import React, { useEffect, lazy, Suspense } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';

// Each tool is its own chunk, loaded when its route is first opened, so the landing page
// no longer ships all 50 calculators in one bundle. The Dashboard stays eager for a fast
// first paint.
const Dilution = lazy(() => import('./pages/Dilution'));
const Molarity = lazy(() => import('./pages/Molarity'));
const Protocols = lazy(() => import('./pages/Protocols'));
const PhCalculator = lazy(() => import('./pages/PhCalculator'));
const ProteinConc = lazy(() => import('./pages/ProteinConc'));
const PercentSol = lazy(() => import('./pages/PercentSol'));
const OopsCalculator = lazy(() => import('./pages/OopsCalculator'));
const PrimerAnalysis = lazy(() => import('./pages/PrimerAnalysis'));
const SdsPage = lazy(() => import('./pages/SdsPage'));
const CellCount = lazy(() => import('./pages/CellCount'));
const Logarithm = lazy(() => import('./pages/Logarithm'));
const LabTimer = lazy(() => import('./pages/LabTimer'));
const FastaCleaner = lazy(() => import('./pages/FastaCleaner'));
const RestrictionFinder = lazy(() => import('./pages/RestrictionFinder'));
const Gibson = lazy(() => import('./pages/Gibson'));
const Digest = lazy(() => import('./pages/Digest'));
const SerialDilution = lazy(() => import('./pages/SerialDilution'));
const LiquidStock = lazy(() => import('./pages/LiquidStock'));
const IonicStrength = lazy(() => import('./pages/IonicStrength'));
const AmmoniumSulfate = lazy(() => import('./pages/AmmoniumSulfate'));
const StandardCurve = lazy(() => import('./pages/StandardCurve'));
const GelLoading = lazy(() => import('./pages/GelLoading'));
const Titer = lazy(() => import('./pages/Titer'));
const Tcid50 = lazy(() => import('./pages/Tcid50'));
const Ic50 = lazy(() => import('./pages/Ic50'));
const PowerSampleSize = lazy(() => import('./pages/PowerSampleSize'));
const ZFactor = lazy(() => import('./pages/ZFactor'));
const DetectionLimit = lazy(() => import('./pages/DetectionLimit'));
const GoldenGate = lazy(() => import('./pages/GoldenGate'));
const Transfection = lazy(() => import('./pages/Transfection'));
const Osmolarity = lazy(() => import('./pages/Osmolarity'));
const Outlier = lazy(() => import('./pages/Outlier'));
const ImageCredits = lazy(() => import('./pages/ImageCredits'));
const CookiesPolicy = lazy(() => import('./pages/CookiesPolicy'));
const AiIllustrator = lazy(() => import('./pages/AiIllustrator'));
const Centrifuge = lazy(() => import('./pages/Centrifuge'));
const NucleicAcid = lazy(() => import('./pages/NucleicAcid'));
const Ligation = lazy(() => import('./pages/Ligation'));
const SeqToolkit = lazy(() => import('./pages/SeqToolkit'));
const MolWeight = lazy(() => import('./pages/MolWeight'));
const ProteinProps = lazy(() => import('./pages/ProteinProps'));
const BufferSelector = lazy(() => import('./pages/BufferSelector'));
const QpcrCalculator = lazy(() => import('./pages/QpcrCalculator'));
const SeedingCalculator = lazy(() => import('./pages/SeedingCalculator'));
const OligoResuspension = lazy(() => import('./pages/OligoResuspension'));
const MediaStocks = lazy(() => import('./pages/MediaStocks'));
const GrowthCalculator = lazy(() => import('./pages/GrowthCalculator'));
const AgaroseGel = lazy(() => import('./pages/AgaroseGel'));
const CopyNumber = lazy(() => import('./pages/CopyNumber'));
const DecayCalculator = lazy(() => import('./pages/DecayCalculator'));
const TransformationEfficiency = lazy(() => import('./pages/TransformationEfficiency'));
const EnzymeKinetics = lazy(() => import('./pages/EnzymeKinetics'));

const App: React.FC = () => {
  // The removed ad panel stored banner images as base64 in localStorage, up to 2 MB per
  // zone. Left behind they would sit unreachable and eat into the ~5 MB origin quota that
  // the calculators use to remember their inputs, so clear them once on load.
  useEffect(() => {
    try {
      ['labsuite_ad_hero', 'labsuite_ad_middle', 'labsuite_ad_footer'].forEach(k =>
        window.localStorage.removeItem(k)
      );
      window.sessionStorage.removeItem('labsuite_admin_auth');
    } catch {
      // Storage can be unavailable (private mode, blocked cookies); nothing to do.
    }
  }, []);

  return (
    <HashRouter>
      <Layout>
        <Suspense fallback={<div className="py-24 text-center text-slate-400 text-sm">Loading…</div>}>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/dilution" element={<Dilution />} />
          <Route path="/molarity" element={<Molarity />} />
          <Route path="/ph" element={<PhCalculator />} />
          <Route path="/protein" element={<ProteinConc />} />
          <Route path="/percent" element={<PercentSol />} />
          <Route path="/protocols" element={<Protocols />} />
          <Route path="/oops" element={<OopsCalculator />} />
          <Route path="/primers" element={<PrimerAnalysis />} />
          <Route path="/sds" element={<SdsPage />} />
          <Route path="/cellcount" element={<CellCount />} />
          <Route path="/log" element={<Logarithm />} />
          <Route path="/timer" element={<LabTimer />} />
          <Route path="/fasta" element={<FastaCleaner />} />
          <Route path="/restriction" element={<RestrictionFinder />} />
          <Route path="/gibson" element={<Gibson />} />
          <Route path="/digest" element={<Digest />} />
          <Route path="/serial" element={<SerialDilution />} />
          <Route path="/liquidstock" element={<LiquidStock />} />
          <Route path="/ionic" element={<IonicStrength />} />
          <Route path="/ammsulfate" element={<AmmoniumSulfate />} />
          <Route path="/stdcurve" element={<StandardCurve />} />
          <Route path="/gelload" element={<GelLoading />} />
          <Route path="/titer" element={<Titer />} />
          <Route path="/tcid50" element={<Tcid50 />} />
          <Route path="/ic50" element={<Ic50 />} />
          <Route path="/power" element={<PowerSampleSize />} />
          <Route path="/zfactor" element={<ZFactor />} />
          <Route path="/lod" element={<DetectionLimit />} />
          <Route path="/goldengate" element={<GoldenGate />} />
          <Route path="/transfection" element={<Transfection />} />
          <Route path="/osmolarity" element={<Osmolarity />} />
          <Route path="/outlier" element={<Outlier />} />
          <Route path="/cookies" element={<CookiesPolicy />} />
          <Route path="/credits" element={<ImageCredits />} />
          <Route path="/ai-image" element={<AiIllustrator />} />
          <Route path="/centrifuge" element={<Centrifuge />} />
          <Route path="/nucleic" element={<NucleicAcid />} />
          <Route path="/ligation" element={<Ligation />} />
          <Route path="/seqtools" element={<SeqToolkit />} />
          <Route path="/molweight" element={<MolWeight />} />
          <Route path="/proteinprops" element={<ProteinProps />} />
          <Route path="/buffers" element={<BufferSelector />} />
          <Route path="/qpcr" element={<QpcrCalculator />} />
          <Route path="/seeding" element={<SeedingCalculator />} />
          <Route path="/oligo" element={<OligoResuspension />} />
          <Route path="/antibiotics" element={<MediaStocks />} />
          <Route path="/growth" element={<GrowthCalculator />} />
          <Route path="/agarose" element={<AgaroseGel />} />
          <Route path="/copynumber" element={<CopyNumber />} />
          <Route path="/decay" element={<DecayCalculator />} />
          <Route path="/transformation" element={<TransformationEfficiency />} />
          <Route path="/kinetics" element={<EnzymeKinetics />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
      </Layout>
    </HashRouter>
  );
};

export default App;