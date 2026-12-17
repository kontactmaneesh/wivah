import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MemberAccessPage } from './features/auth/MemberAccessPage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { LandingPage } from './features/landing/LandingPage';
import { PublicProfilePage } from './features/landing/PublicProfilePage';
import { ProfileManagementPage } from './features/profiles/ProfileManagementPage';
import { MockMemberProfilePage } from './features/profiles/MockMemberProfilePage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/profiles/:profileId" element={<PublicProfilePage />} />
        <Route path="/member/profiles" element={<ProfileManagementPage />} />
        <Route path="/demo/profiles" element={import.meta.env.DEV ? <MockMemberProfilePage /> : <Navigate to="/" replace />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route
          path="/demo/dashboard"
          element={import.meta.env.DEV ? <DashboardPage isDemoPreview /> : <Navigate to="/" replace />}
        />
        <Route path="/login" element={<MemberAccessPage key="login" mode="login" />} />
        <Route path="/register" element={<MemberAccessPage key="register" mode="register" />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
