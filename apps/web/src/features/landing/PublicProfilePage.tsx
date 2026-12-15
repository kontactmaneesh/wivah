import { Link, useParams } from 'react-router-dom';
import { Icon } from '../dashboard/components/Icon';
import { PublicHeader } from './components/PublicHeader';
import { findPublicProfile } from './publicProfiles';

export function PublicProfilePage() {
  const { profileId } = useParams();
  const profile = findPublicProfile(profileId);

  if (!profile) {
    return (
      <main className="public-message-page">
        <div className="public-message-card">
          <span className="brand-mark"><Icon name="heart" size={17} /></span>
          <h1>Profile not found</h1>
          <p>This sample public profile may have been removed.</p>
          <Link className="button button-primary" to="/">Back to Wivah</Link>
        </div>
      </main>
    );
  }

  return (
    <div className="public-site profile-detail-page">
      <PublicHeader />
      <main className="page-width public-profile-detail">
        <Link className="detail-back-link" to="/#browse"><span aria-hidden="true">←</span> Back to public profiles</Link>
        <article className="detail-card">
          <div className="detail-photo-wrap">
            <img src={profile.image} alt={`Sample portrait for ${profile.name}`} />
            <span className="approved-label"><span aria-hidden="true">✓</span> Approved · Sample</span>
          </div>
          <div className="detail-content">
            <span className="detail-kicker">{profile.category === 'BRIDE' ? 'Bride profile' : 'Groom profile'} · Public summary</span>
            <h1>{profile.name}, {profile.age}</h1>
            <p className="detail-location"><Icon name="pin" size={16} />{profile.city}</p>
            <p className="detail-headline">{profile.headline}</p>
            <div className="detail-public-facts">
              <div><span>Gender</span><strong>{profile.genderLabel}</strong></div>
              <div><span>Marital status</span><strong>{profile.maritalStatus}</strong></div>
              <div><span>Profession</span><strong>{profile.profession}</strong></div>
              <div><span>Highest qualification</span><strong>{profile.education}</strong></div>
            </div>
            <aside className="detail-privacy-note"><Icon name="help" size={17} /><p>This is a sample public summary. Private details such as contact information are not shown to guests.</p></aside>
            <div className="detail-actions"><Link className="button button-primary" to="/register">Register to Express Interest <Icon name="arrow" size={15} /></Link><Link className="detail-login-link" to="/login">Already have an account? Login</Link></div>
          </div>
        </article>
      </main>
    </div>
  );
}
