import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icon } from '../dashboard/components/Icon';
import { authErrorMessage, registerVerifiedMember, requestEmailOtp, verifyEmailOtp } from './auth.api';
import type { OtpPurpose, SignupProfile } from './auth.api';
import { SignupProfileFields, type SignupProfileInput } from './SignupProfileFields';

type AuthMode = 'login' | 'register';
type AuthStep = 'email' | 'code' | 'password';

export function AuthEntryPage({ mode }: { mode: AuthMode }) {
  const navigate = useNavigate();
  const isRegister = mode === 'register';
  const purpose: OtpPurpose = isRegister ? 'REGISTRATION' : 'LOGIN';
  const [step, setStep] = useState<AuthStep>('email');
  const [email, setEmail] = useState('');
  const [profileInput, setProfileInput] = useState<SignupProfileInput>({
    displayName: '', gender: '', genderDescription: '', dateOfBirth: '',
  });
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [localCode, setLocalCode] = useState<string>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = window.setTimeout(() => setResendSeconds((seconds) => seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendSeconds]);

  async function handleRequestCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setNotice('');

    setIsSubmitting(true);

    try {
      const normalizedEmail = email.trim().toLowerCase();
      const issuedLocalCode = await requestEmailOtp(normalizedEmail, purpose);
      setEmail(normalizedEmail);
      setCode('');
      setLocalCode(issuedLocalCode);
      setStep('code');
      setResendSeconds(60);
      if (!issuedLocalCode) {
        setNotice('If this email can be used for this action, we will send a six-digit verification code. It expires in five minutes.');
      }
    } catch (requestError) {
      setError(authErrorMessage(requestError, 'request'));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleVerifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!/^\d{6}$/.test(code)) {
      setError('Enter the six-digit verification code.');
      return;
    }

    setError('');
    setNotice('');
    setIsSubmitting(true);
    try {
      await verifyEmailOtp(email, purpose, code);
      if (isRegister) setStep('password');
      else navigate('/dashboard', { replace: true });
    } catch (verifyError) {
      setError(authErrorMessage(verifyError, 'verify'));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleCompleteRegistration(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const length = Array.from(password.normalize('NFC')).length;
    if (length < 10 || length > 128) {
      setError('Use 10 to 128 characters. A passphrase is welcome.');
      return;
    }
    const { gender, dateOfBirth } = profileInput;
    const displayName = profileInput.displayName.trim();
    const genderDescription = profileInput.genderDescription.trim();
    if (!gender || !dateOfBirth || displayName.length < 2 || (gender === 'SELF_DESCRIBED' && !genderDescription)) {
      setError('Complete your profile details before continuing.');
      return;
    }
    const signupProfile: SignupProfile = { displayName, gender, dateOfBirth, genderDescription: gender === 'SELF_DESCRIBED' ? genderDescription : undefined };
    setIsSubmitting(true);
    try {
      await registerVerifiedMember({ email, password, signupProfile });
      navigate('/dashboard', { replace: true });
    } catch (requestError) {
      setError(authErrorMessage(requestError, 'verify'));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResend() {
    if (resendSeconds > 0 || isResending) return;
    setError('');
    setNotice('');
    setIsResending(true);
    try {
      const issuedLocalCode = await requestEmailOtp(email, purpose, 'resend');
      setLocalCode(issuedLocalCode);
      setResendSeconds(60);
      if (!issuedLocalCode) {
        setNotice('If this email can be used for this action, we will send a new verification code.');
      }
    } catch (requestError) {
      setError(authErrorMessage(requestError, 'request'));
    } finally {
      setIsResending(false);
    }
  }

  function changeEmail() {
    setStep('email');
    setCode('');
    setLocalCode(undefined);
    setResendSeconds(0);
    setError('');
    setNotice('');
  }

  return (
    <main className="public-message-page auth-entry-page">
      <section className="public-message-card auth-card" aria-labelledby="auth-heading">
        <Link className="brand auth-brand" to="/" aria-label="Wivaah home">
          <span className="brand-mark" aria-hidden="true"><Icon name="heart" size={17} /></span>
          <span className="brand-copy"><strong>Wivaah</strong><small>Curated Matrimony</small></span>
        </Link>
        <span className="detail-kicker">Member access</span>
        <h1 id="auth-heading">
          {step === 'code'
            ? localCode ? 'Enter the development code' : 'Check your email'
            : step === 'password' ? 'Create your password'
            : isRegister ? 'Create your Wivaah account' : 'Welcome back'}
        </h1>
        <p>
          {step === 'code'
            ? localCode
              ? <>Use the development code below to continue with <strong className="auth-email-value">{email}</strong>.</>
              : <>Enter the six-digit code sent to <strong className="auth-email-value">{email}</strong>.</>
            : step === 'password' ? <>Your email is verified. Choose a password to finish creating your account.</>
              : isRegister
              ? 'Verify your email to continue. You will create a password and profile next.'
              : 'Enter your registered email and we will send you a sign-in code.'}
        </p>

        {step === 'email' ? (
          <form className="auth-form" onSubmit={handleRequestCode}>
            <label className="auth-field" htmlFor="auth-email">Email address</label>
            <input
              id="auth-email"
              className="auth-input"
              type="email"
              name="email"
              autoComplete="email"
              inputMode="email"
              maxLength={320}
              placeholder="you@example.com"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={isSubmitting}
            />
            <button className="button button-primary auth-submit" type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Sending…' : 'Send verification code'}
            </button>
          </form>
        ) : step === 'code' ? (
          <form className="auth-form" onSubmit={handleVerifyCode}>
            <label className="auth-field" htmlFor="auth-code">Six-digit verification code</label>
            <input
              id="auth-code"
              className="auth-input auth-code-input"
              type="text"
              name="one-time-code"
              autoComplete="one-time-code"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              placeholder="000000"
              required
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
              disabled={isSubmitting}
            />
            {localCode && <p className="auth-feedback auth-notice">Local development code: <strong>{localCode}</strong></p>}
            <button className="button button-primary auth-submit" type="submit" disabled={isSubmitting || code.length !== 6}>
              {isSubmitting ? 'Verifying…' : 'Verify and continue'}
            </button>
            <div className="auth-code-actions">
              <button className="auth-text-button" type="button" onClick={changeEmail} disabled={isSubmitting || isResending}>{isRegister ? 'Edit signup details' : 'Change email'}</button>
              <button className="auth-text-button" type="button" onClick={handleResend} disabled={resendSeconds > 0 || isResending || isSubmitting}>
                {isResending ? 'Sending…' : resendSeconds > 0 ? `Resend code in ${resendSeconds}s` : 'Resend code'}
              </button>
            </div>
          </form>
        ) : (
          <form className="auth-form" onSubmit={handleCompleteRegistration}>
            <label className="auth-field" htmlFor="auth-password">Password</label>
            <input id="auth-password" className="auth-input" type="password" autoComplete="new-password" minLength={10} maxLength={512} required value={password} onChange={(event) => setPassword(event.target.value)} disabled={isSubmitting} />
            <p className="auth-feedback">Use 10 to 128 characters. No character mix is required.</p>
            <SignupProfileFields value={profileInput} onChange={setProfileInput} disabled={isSubmitting} />
            <button className="button button-primary auth-submit" type="submit" disabled={isSubmitting}>{isSubmitting ? 'Creating…' : 'Create account'}</button>
          </form>
        )}

        {error && <p className="auth-feedback auth-error" role="alert">{error}</p>}
        {notice && <p className="auth-feedback auth-notice" role="status" aria-live="polite">{notice}</p>}

        {import.meta.env.DEV && (
          <aside className="auth-demo-preview">
            <strong>Just exploring?</strong>
            <span>Open the sample dashboard locally without signing in. This demo option is disabled in production.</span>
            <Link className="button button-outline" to="/demo/dashboard">Open demo dashboard</Link>
          </aside>
        )}

        <div className="auth-switch">
          {isRegister ? 'Already registered?' : 'New to Wivaah?'}{' '}
          <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Login' : 'Register free'}</Link>
        </div>
        <Link className="auth-home-link" to="/">Back to public homepage</Link>
      </section>
    </main>
  );
}
