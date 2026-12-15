import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthEntryPage } from './features/auth/AuthEntryPage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { LandingPage } from './features/landing/LandingPage';
import { PublicProfilePage } from './features/landing/PublicProfilePage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/profiles/:profileId" element={<PublicProfilePage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route
          path="/demo/dashboard"
          element={import.meta.env.DEV ? <DashboardPage isDemoPreview /> : <Navigate to="/" replace />}
        />
        <Route path="/login" element={<AuthEntryPage mode="login" />} />
        <Route path="/register" element={<AuthEntryPage mode="register" />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
