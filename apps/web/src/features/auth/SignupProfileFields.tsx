import { dateEighteenYearsAgo, genderOptions } from '../profiles/profile-fields';
import type { SignupProfile } from './auth.api';

export type SignupProfileInput = Omit<SignupProfile, 'gender' | 'genderDescription'> & {
  gender: SignupProfile['gender'] | '';
  genderDescription: string;
};

export function SignupProfileFields({ value, onChange, disabled }: {
  value: SignupProfileInput;
  onChange: (value: SignupProfileInput) => void;
  disabled: boolean;
}) {
  return (
    <>
      <label className="auth-field" htmlFor="signup-display-name">Profile display name</label>
      <input
        className="auth-input"
        id="signup-display-name"
        autoComplete="nickname"
        required
        minLength={2}
        maxLength={80}
        disabled={disabled}
        value={value.displayName}
        onChange={(event) => onChange({ ...value, displayName: event.target.value })}
      />
      <label className="auth-field" htmlFor="signup-gender">Profile gender</label>
      <select
        className="auth-input"
        id="signup-gender"
        required
        disabled={disabled}
        value={value.gender}
        onChange={(event) => onChange({ ...value, gender: event.target.value as SignupProfileInput['gender'] })}
      >
        <option value="">Select gender</option>
        {genderOptions.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
      {value.gender === 'SELF_DESCRIBED' && (
        <>
          <label className="auth-field" htmlFor="signup-gender-description">Gender description</label>
          <input
            className="auth-input"
            id="signup-gender-description"
            required
            maxLength={100}
            disabled={disabled}
            value={value.genderDescription}
            onChange={(event) => onChange({ ...value, genderDescription: event.target.value })}
          />
        </>
      )}
      <label className="auth-field" htmlFor="signup-date-of-birth">Date of birth</label>
      <input
        className="auth-input"
        id="signup-date-of-birth"
        type="date"
        autoComplete="bday"
        max={dateEighteenYearsAgo()}
        aria-describedby="signup-date-help"
        required
        disabled={disabled}
        value={value.dateOfBirth}
        onChange={(event) => onChange({ ...value, dateOfBirth: event.target.value })}
      />
      <small className="auth-field" id="signup-date-help">You must be at least 18. Your full birth date stays private.</small>
    </>
  );
}
