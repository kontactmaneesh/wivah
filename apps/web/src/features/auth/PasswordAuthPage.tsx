import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icon } from '../dashboard/components/Icon';
import { ActionButton } from '../../components/ui/ActionButton';
import { FeedbackMessage } from '../../components/ui/FeedbackMessage';
import { FormField } from '../../components/ui/FormField';
import { SignupProfileFields, type SignupProfileInput } from './SignupProfileFields';
import { loginMember, submitPasswordCredentials, type PasswordPilotPolicy } from './auth.api';

export function PasswordAuthPage({ mode, policy, production = false }: { mode: 'register' | 'login'; policy: PasswordPilotPolicy; production?: boolean }) {
  const navigate = useNavigate();
  const isRegister = mode === 'register';
  const [channel, setChannel] = useState<'email' | 'mobile'>('email');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [profile, setProfile] = useState<SignupProfileInput>({ displayName: '', gender: '', genderDescription: '', dateOfBirth: '' });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const { minPasswordLength, maxPasswordLength } = policy;
  const lengthMessage = `Use ${minPasswordLength} to ${maxPasswordLength} characters.`;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError('');

    const length = Array.from(password.normalize('NFC')).length;
    if (isRegister && (length < minPasswordLength || length > maxPasswordLength)) {
      setError(lengthMessage);
      return;
    }
    const { gender, dateOfBirth } = profile;
    const displayName = profile.displayName.trim();
    const genderDescription = profile.genderDescription.trim();
    if (isRegister && (!gender || !dateOfBirth || displayName.length < 2 || (gender === 'SELF_DESCRIBED' && !genderDescription))) {
      setError('Complete your profile details before continuing.');
      return;
    }

    const contact = channel === 'email' ? { email: identifier.trim() } : { mobileNumber: identifier.trim() };
    const signupProfile = isRegister && gender ? {
      displayName, gender, dateOfBirth, genderDescription: gender === 'SELF_DESCRIBED' ? genderDescription : undefined,
    } : undefined;

    setSubmitting(true);
    try {
      if (production) await loginMember(channel === 'email' ? { email: identifier.trim().toLowerCase() } : { mobileNumber: identifier.trim() }, password);
      else await submitPasswordCredentials(mode, { ...contact, password, signupProfile });
      navigate('/dashboard', { replace: true });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="public-message-page auth-entry-page">
      <section className="public-message-card auth-card" aria-labelledby="password-auth-title">
        <Link className="brand auth-brand" to="/" aria-label="Wivaah home">
          <span className="brand-mark" aria-hidden="true"><Icon name="heart" size={17} /></span>
          <span className="brand-copy"><strong>Wivaah</strong><small>Curated Matrimony</small></span>
        </Link>
        <span className="detail-kicker">{production ? 'Member access' : 'Local test account'}</span>
        <h1 id="password-auth-title">{isRegister ? 'Create your Wivaah account' : 'Welcome back'}</h1>
        <p>{isRegister ? 'Use a fictional email or mobile number to create a private test profile.' : 'Sign in with your email or mobile number and password.'}</p>
        <form className="auth-form" onSubmit={submit}>
          <fieldset className="flex flex-wrap gap-4" disabled={submitting}>
            <legend className="auth-field mb-2">{isRegister ? 'Register with' : 'Sign in with'}</legend>
            {(['email', 'mobile'] as const).map((option) => (
              <label key={option} className="auth-field inline-flex items-center gap-2">
                <input className="accent-[#70283f]" name="identifier-kind" type="radio" value={option} checked={channel === option}
                  onChange={() => { setChannel(option); setIdentifier(''); setError(''); }} />
                {option === 'email' ? 'Email' : 'Mobile'}
              </label>
            ))}
          </fieldset>
          <FormField id="password-identifier" label={channel === 'email' ? 'Email address' : 'India mobile number'} required>
            {(fieldProps) => <input {...fieldProps} className="auth-input" type={channel === 'email' ? 'email' : 'tel'}
              autoComplete="username" maxLength={channel === 'email' ? 320 : 40} required disabled={submitting}
              value={identifier} onChange={(event) => setIdentifier(event.target.value)} />}
          </FormField>
          <FormField id="member-password" label="Password" required help={isRegister ? `${lengthMessage} A passphrase is welcome.` : undefined}>
            {(fieldProps) => <input {...fieldProps} className="auth-input" type="password" required maxLength={512}
              autoComplete={isRegister ? 'new-password' : 'current-password'} disabled={submitting}
              value={password} onChange={(event) => setPassword(event.target.value)} />}
          </FormField>
          {isRegister && <SignupProfileFields value={profile} onChange={setProfile} disabled={submitting} />}
          {error && <FeedbackMessage tone="error" className="auth-feedback auth-error">{error}</FeedbackMessage>}
          <ActionButton className="auth-submit" type="submit" busy={submitting}>
            {submitting ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}
          </ActionButton>
        </form>
        {!isRegister && !production && <Link className="auth-home-link" to="/forgot-password">Forgot password?</Link>}
        {!isRegister && production && <Link className="auth-home-link" to="/forgot-password">Forgot password?</Link>}
        {!isRegister && production && <Link className="auth-home-link" to="/set-password">Set a password for my verified account</Link>}
        <div className="auth-switch">
          {isRegister ? 'If you already have an account, ' : 'New to Wivaah? '}
          <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'sign in' : 'Register'}</Link>
        </div>
        <Link className="auth-home-link" to="/">Back to public homepage</Link>
      </section>
    </main>
  );
}
