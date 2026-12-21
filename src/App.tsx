import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { AppPreferencesProvider } from './context/AppPreferencesContext';
import { AlertsPage } from './pages/AlertsPage';
import { HomePage } from './pages/HomePage';
import { LocationDetailsPage } from './pages/LocationDetailsPage';
import { PlanRoutePage } from './pages/PlanRoutePage';
import { RainForecastPage } from './pages/RainForecastPage';
import { RiskMapPage } from './pages/RiskMapPage';
import { SettingsPage } from './pages/SettingsPage';
import { DemoPage } from './pages/DemoPage';

export function App() {
  return (
    <AppPreferencesProvider>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/map" element={<RiskMapPage />} />
            <Route path="/route" element={<PlanRoutePage />} />
            <Route path="/forecast" element={<RainForecastPage />} />
            <Route path="/alerts" element={<AlertsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/demo" element={<DemoPage />} />
            <Route path="/locations/:id" element={<LocationDetailsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </AppPreferencesProvider>
  );
}

export default App;
