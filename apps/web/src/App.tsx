import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MemberAccessPage } from './features/auth/MemberAccessPage';
import { PasswordProofPage } from './features/auth/PasswordProofPage';
import { EmailAdditionPage } from './features/auth/EmailAdditionPage';
import { NotificationsPage } from './features/notifications/NotificationsPage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { LandingPage } from './features/landing/LandingPage';
import { PublicProfilePage } from './features/landing/PublicProfilePage';
import { ProfileManagementPage } from './features/profiles/ProfileManagementPage';
import { PartnerPreferencesPage } from './features/profiles/PartnerPreferencesPage';
import { MockMemberProfilePage } from './features/profiles/MockMemberProfilePage';
import { MemberLayout } from './features/dashboard/MemberLayout';
import { MemberDashboardPage } from './features/dashboard/MemberDashboardPage';
import { MemberDiscoverPage } from './features/landing/MemberDiscoverPage';
import { MemberPublicProfilePage } from './features/landing/MemberPublicProfilePage';
import { ShortlistedPage } from './features/shortlists/ShortlistedPage';
import { InterestsPage } from './features/interests/InterestsPage';
import { RecommendationsPage } from './features/recommendations/RecommendationsPage';
import { AdminLoginPage, AdminReviewPage, AdminPhotoReviewPage } from './features/admin/AdminPages';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/profiles/:profileId" element={<PublicProfilePage />} />
        <Route path="/demo/profiles" element={import.meta.env.DEV ? <MockMemberProfilePage /> : <Navigate to="/" replace />} />
        <Route element={<MemberLayout />}>
          <Route path="/dashboard" element={<MemberDashboardPage />} />
          <Route path="/member/discover" element={<MemberDiscoverPage />} />
          <Route path="/member/discover/:profileId" element={<MemberPublicProfilePage />} />
          <Route path="/member/recommendations" element={<RecommendationsPage />} />
          <Route path="/member/shortlisted" element={<ShortlistedPage />} />
          <Route path="/member/interests" element={<InterestsPage />} />
          <Route path="/member/notifications" element={<NotificationsPage />} />
          <Route path="/member/profiles" element={<ProfileManagementPage />} />
          <Route path="/member/partner-preferences" element={<PartnerPreferencesPage />} />
          <Route path="/member/account/email" element={<EmailAdditionPage />} />
        </Route>
        <Route
          path="/demo/dashboard"
          element={import.meta.env.DEV ? <DashboardPage isDemoPreview /> : <Navigate to="/" replace />}
        />
        <Route path="/login" element={<MemberAccessPage key="login" mode="login" />} />
        <Route path="/register" element={<MemberAccessPage key="register" mode="register" />} />
        <Route path="/forgot-password" element={<PasswordProofPage kind="recover" />} />
        <Route path="/set-password" element={<PasswordProofPage kind="enroll" />} />
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/admin/reviews" element={<AdminReviewPage />} />
        <Route path="/admin/reviews/:profileId" element={<AdminReviewPage />} />
        <Route path="/admin/photos" element={<AdminPhotoReviewPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
