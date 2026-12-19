import { useEffect, useRef } from 'react';
import type { MatchProfile } from '../dashboard.types';
import { Icon } from './Icon';

export function MatchProfileDialog({ profile, onClose }: { profile: MatchProfile; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="match-profile-dialog"
      aria-labelledby="match-profile-dialog-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Tab') return;
        const dialog = dialogRef.current;
        if (!dialog) return;
        const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ));
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (first === last || (event.shiftKey && document.activeElement === first) || (!event.shiftKey && document.activeElement === last)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      }}
    >
      <article className="match-profile-dialog-content">
        <img className="match-profile-dialog-photo" src={profile.image} alt={`Sample profile portrait for ${profile.name}`} />
        <div className="match-profile-dialog-details">
          <div className="match-profile-dialog-heading">
            <div>
              <span className="sample-tag">Sample profile</span>
              <h2 id="match-profile-dialog-title">{profile.name}, {profile.age}</h2>
            </div>
            <button className="match-profile-dialog-close" type="button" aria-label="Close profile details" onClick={() => dialogRef.current?.close()}>
              <Icon name="close" size={18} />
            </button>
          </div>

          <p className="match-profile-dialog-location"><Icon name="pin" size={15} />{profile.city}</p>
          <div className="match-profile-dialog-facts">
            <div><Icon name="briefcase" size={16} /><span><small>Profession</small><strong>{profile.profession}</strong></span></div>
            <div><Icon name="education" size={16} /><span><small>Education</small><strong>{profile.education}</strong></span></div>
          </div>

          <section className="match-profile-alignment" aria-labelledby="match-profile-alignment-title">
            <div className="match-profile-alignment-score"><span>Preference alignment</span><strong>{profile.score}%</strong></div>
            <h3 id="match-profile-alignment-title">Why this profile is shown</h3>
            <ul>{profile.reasons.map((reason) => <li key={reason}><Icon name="check" size={14} />{reason}</li>)}</ul>
          </section>

          <p className="match-profile-dialog-note">This is sample dashboard content for preview. Profile details will come from member data when the recommendations API is connected.</p>
        </div>
      </article>
    </dialog>
  );
}
