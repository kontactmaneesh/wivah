import { Link } from 'react-router-dom';
import { useMemberContext } from '../dashboard/MemberLayout';
import { PartnerPreferencesEditor } from './PartnerPreferencesEditor';

export function PartnerPreferencesPage() {
  const { profile } = useMemberContext();

  return <section className="member-profile-content" aria-labelledby="partner-preferences-title">
    <div className="mb-7">
      <span className="text-label font-semibold uppercase tracking-[0.12em] text-primary">Private settings</span>
      <h1 id="partner-preferences-title" className="mt-2 font-serif text-page-title font-semibold text-ink">Partner preferences</h1>
      <p className="mt-2 max-w-2xl text-body leading-relaxed text-muted">Choose what matters to you. Required criteria filter recommendations; Preferred criteria help order them. These settings are private and save independently of profile review.</p>
    </div>
    {profile ? <div className="max-w-4xl rounded-2xl border border-outline bg-surface p-5 shadow-sm sm:p-7"><PartnerPreferencesEditor profileId={profile.id} /></div>
      : <div className="max-w-xl rounded-2xl border border-outline bg-surface p-6"><h2 className="font-serif text-section-title font-semibold">Create a profile first</h2><p className="mt-2 text-body text-muted">Partner preferences are saved to a profile you own.</p><Link className="button button-primary mt-5" to="/member/profiles">Open My Profile</Link></div>}
  </section>;
}
