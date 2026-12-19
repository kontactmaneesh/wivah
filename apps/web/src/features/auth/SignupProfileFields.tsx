import { dateEighteenYearsAgo, genderOptions } from '../profiles/profile-fields';
import type { SignupProfile } from './auth.api';
import { FormField } from '../../components/ui/FormField';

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
      <FormField id="signup-display-name" label="Profile display name" required>
        {(fieldProps) => <input {...fieldProps} className="auth-input" autoComplete="nickname" required minLength={2} maxLength={80} disabled={disabled} value={value.displayName} onChange={(event) => onChange({ ...value, displayName: event.target.value })} />}
      </FormField>
      <FormField id="signup-gender" label="Profile gender" required>
        {(fieldProps) => <select {...fieldProps} className="auth-input" required disabled={disabled} value={value.gender} onChange={(event) => onChange({ ...value, gender: event.target.value as SignupProfileInput['gender'] })}>
          <option value="">Select gender</option>
          {genderOptions.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>}
      </FormField>
      {value.gender === 'SELF_DESCRIBED' && (
        <FormField id="signup-gender-description" label="Gender description" required>
          {(fieldProps) => <input {...fieldProps} className="auth-input" required maxLength={100} disabled={disabled} value={value.genderDescription} onChange={(event) => onChange({ ...value, genderDescription: event.target.value })} />}
        </FormField>
      )}
      <FormField id="signup-date-of-birth" label="Date of birth" required help="You must be at least 18. Your full birth date stays private.">
        {(fieldProps) => <input {...fieldProps} className="auth-input" type="date" autoComplete="bday" max={dateEighteenYearsAgo()} required disabled={disabled} value={value.dateOfBirth} onChange={(event) => onChange({ ...value, dateOfBirth: event.target.value })} />}
      </FormField>
    </>
  );
}
