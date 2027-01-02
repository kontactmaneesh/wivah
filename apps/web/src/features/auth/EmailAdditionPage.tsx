import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthApiError, confirmEmailAddition, requestEmailAddition, verifyEmailOtp } from './auth.api';

export function EmailAdditionPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<'email' | 'code' | 'confirm'>('email');
  const [email, setEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [code, setCode] = useState('');
  const [localCode, setLocalCode] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = window.setTimeout(() => setResendSeconds(value => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendSeconds]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError(''); setNotice('');
    try {
      if (step === 'email') {
        const issued = await requestEmailAddition(email.trim().toLowerCase(), currentPassword);
        setEmail(email.trim().toLowerCase()); setLocalCode(issued); setStep('code'); setResendSeconds(60);
        setNotice('If this address can be verified, a six-digit code will arrive shortly.');
      } else if (step === 'code') {
        await verifyEmailOtp(email, 'EMAIL_CHANGE', code);
        setStep('confirm');
      } else {
        await confirmEmailAddition();
        navigate('/dashboard', { replace: true });
      }
    } catch (requestError) {
      setError(requestError instanceof AuthApiError && requestError.status === 401
        ? 'We could not verify this request. Sign in again or check your password and code.'
        : 'We could not complete email verification. Check the details and try again.');
    } finally { setBusy(false); }
  }

  async function resend() {
    if (busy || resendSeconds > 0) return;
    setBusy(true); setError('');
    try { setLocalCode(await requestEmailAddition(email, currentPassword)); setResendSeconds(60); }
    catch { setError('We could not send a new code. Recheck your password and try again shortly.'); }
    finally { setBusy(false); }
  }

  return <section className="public-message-card auth-card" aria-labelledby="email-add-title">
    <span className="detail-kicker">Account security</span>
    <h1 id="email-add-title">Add and verify email</h1>
    <p>{step === 'email' ? 'Re-enter your password and the email address you want to add to this account.' : step === 'code' ? `Enter the six-digit code sent to ${email}.` : 'Your code is verified. Confirm to add this address to your account.'}</p>
    <form className="auth-form" onSubmit={submit}>
      {step === 'email' && <>
        <label className="auth-field" htmlFor="new-email">Email address</label>
        <input className="auth-input" id="new-email" type="email" autoComplete="email" maxLength={320} required value={email} onChange={event => setEmail(event.target.value)} />
        <label className="auth-field" htmlFor="current-password">Current password</label>
        <input className="auth-input" id="current-password" type="password" autoComplete="current-password" maxLength={512} required value={currentPassword} onChange={event => setCurrentPassword(event.target.value)} />
      </>}
      {step === 'code' && <>
        <label className="auth-field" htmlFor="email-code">Six-digit verification code</label>
        <input className="auth-input auth-code-input" id="email-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={event => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} />
        {localCode && <p className="auth-feedback auth-notice" role="status" aria-live="polite">Local development code: <strong>{localCode}</strong></p>}
        <button className="auth-text-button" type="button" onClick={() => void resend()} disabled={busy || resendSeconds > 0}>{busy ? 'Sending…' : resendSeconds > 0 ? `Resend code in ${resendSeconds}s` : 'Resend code'}</button>
      </>}
      {error && <p className="auth-feedback auth-error" role="alert">{error}</p>}
      {notice && <p className="auth-feedback auth-notice" role="status" aria-live="polite">{notice}</p>}
      <button className="button button-primary auth-submit" disabled={busy}>{busy ? 'Please wait…' : step === 'email' ? 'Send verification code' : step === 'code' ? 'Verify email' : 'Add verified email'}</button>
    </form>
  </section>;
}
