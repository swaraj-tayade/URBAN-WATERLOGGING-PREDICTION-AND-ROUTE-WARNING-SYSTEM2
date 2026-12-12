import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { AlertsPage } from './pages/AlertsPage';
import { HomePage } from './pages/HomePage';
import { LocationDetailsPage } from './pages/LocationDetailsPage';
import { PlanRoutePage } from './pages/PlanRoutePage';
import { RainForecastPage } from './pages/RainForecastPage';
import { RiskMapPage } from './pages/RiskMapPage';

export function App() {
  return (
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/map" element={<RiskMapPage />} />
          <Route path="/route" element={<PlanRoutePage />} />
          <Route path="/forecast" element={<RainForecastPage />} />
          <Route path="/alerts" element={<AlertsPage />} />
          <Route path="/locations/:id" element={<LocationDetailsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}

export default App;
