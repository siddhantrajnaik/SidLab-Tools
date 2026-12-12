import React, { useEffect } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Dilution from './pages/Dilution';
import Molarity from './pages/Molarity';
import Protocols from './pages/Protocols';
import PhCalculator from './pages/PhCalculator';
import ProteinConc from './pages/ProteinConc';
import PercentSol from './pages/PercentSol';
import OopsCalculator from './pages/OopsCalculator';
import PrimerAnalysis from './pages/PrimerAnalysis';
import SdsPage from './pages/SdsPage';
import CellCount from './pages/CellCount';
import Logarithm from './pages/Logarithm';
import LabTimer from './pages/LabTimer';
import FastaCleaner from './pages/FastaCleaner';
import RestrictionFinder from './pages/RestrictionFinder';
import Gibson from './pages/Gibson';
import Digest from './pages/Digest';
import SerialDilution from './pages/SerialDilution';
import LiquidStock from './pages/LiquidStock';
import IonicStrength from './pages/IonicStrength';
import AmmoniumSulfate from './pages/AmmoniumSulfate';
import StandardCurve from './pages/StandardCurve';
import GelLoading from './pages/GelLoading';
import Titer from './pages/Titer';
import Tcid50 from './pages/Tcid50';
import Ic50 from './pages/Ic50';
import PowerSampleSize from './pages/PowerSampleSize';
import ZFactor from './pages/ZFactor';
import DetectionLimit from './pages/DetectionLimit';
import GoldenGate from './pages/GoldenGate';
import Transfection from './pages/Transfection';
import Osmolarity from './pages/Osmolarity';
import Outlier from './pages/Outlier';
import ImageCredits from './pages/ImageCredits';
import CookiesPolicy from './pages/CookiesPolicy';
import AiIllustrator from './pages/AiIllustrator';
import Centrifuge from './pages/Centrifuge';
import NucleicAcid from './pages/NucleicAcid';
import Ligation from './pages/Ligation';
import SeqToolkit from './pages/SeqToolkit';
import MolWeight from './pages/MolWeight';
import ProteinProps from './pages/ProteinProps';
import BufferSelector from './pages/BufferSelector';
import QpcrCalculator from './pages/QpcrCalculator';
import SeedingCalculator from './pages/SeedingCalculator';
import OligoResuspension from './pages/OligoResuspension';
import MediaStocks from './pages/MediaStocks';
import GrowthCalculator from './pages/GrowthCalculator';
import AgaroseGel from './pages/AgaroseGel';
import CopyNumber from './pages/CopyNumber';
import DecayCalculator from './pages/DecayCalculator';
import TransformationEfficiency from './pages/TransformationEfficiency';
import EnzymeKinetics from './pages/EnzymeKinetics';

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
      </Layout>
    </HashRouter>
  );
};

export default App;