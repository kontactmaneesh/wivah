import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { completePasswordProof, requestEmailOtp, verifyEmailOtp } from './auth.api';

export function PasswordProofPage({ kind }: { kind: 'recover' | 'enroll' }) {
  const navigate = useNavigate();
  const purpose = kind === 'recover' ? 'RECOVERY' : 'ENROLLMENT';
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [localCode, setLocalCode] = useState<string>();
  const [step, setStep] = useState<'email' | 'code' | 'password'>('email');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = window.setTimeout(() => setResendSeconds(value => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendSeconds]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError('');
    try {
      if (step === 'email') { const issued = await requestEmailOtp(email.trim().toLowerCase(), purpose); setEmail(email.trim().toLowerCase()); setLocalCode(issued); setStep('code'); setResendSeconds(60); }
      else if (step === 'code') { await verifyEmailOtp(email.trim().toLowerCase(), purpose, code); setStep('password'); }
      else {
        const length = Array.from(password.normalize('NFC')).length;
        if (length < 10 || length > 128) throw new Error('Use 10 to 128 characters.');
        await completePasswordProof(kind, password);
        navigate('/login', { replace: true });
      }
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not complete this request.'); }
    finally { setBusy(false); }
  }

  async function resend() {
    if (busy || resendSeconds > 0) return;
    setBusy(true); setError('');
    try { setLocalCode(await requestEmailOtp(email, purpose, 'resend')); setResendSeconds(60); }
    catch { setError('We could not send a new code. Try again shortly.'); }
    finally { setBusy(false); }
  }

  return <main className="public-message-page auth-entry-page"><section className="public-message-card auth-card">
    <span className="detail-kicker">Member access</span>
    <h1>{kind === 'recover' ? 'Reset your password' : 'Set your password'}</h1>
    <p>{step === 'email' ? 'Enter the verified email address on your account.' : step === 'code' ? `Enter the six-digit code sent to ${email}.` : 'Choose a password with 10 to 128 characters.'}</p>
    <form className="auth-form" onSubmit={submit}>
      {step === 'email' && <><label className="auth-field" htmlFor="proof-email">Email address</label><input id="proof-email" className="auth-input" type="email" autoComplete="email" required maxLength={320} value={email} onChange={e => setEmail(e.target.value)} /></>}
      {step === 'code' && <><label className="auth-field" htmlFor="proof-code">Six-digit verification code</label><input id="proof-code" className="auth-input" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} /></>}
      {step === 'code' && localCode && <p className="auth-feedback auth-notice" role="status" aria-live="polite">Local development code: <strong>{localCode}</strong></p>}
      {step === 'code' && <button className="auth-text-button" type="button" onClick={() => void resend()} disabled={busy || resendSeconds > 0}>{busy ? 'Sending…' : resendSeconds > 0 ? `Resend code in ${resendSeconds}s` : 'Resend code'}</button>}
      {step === 'password' && <><label className="auth-field" htmlFor="proof-password">New password</label><input id="proof-password" className="auth-input" type="password" autoComplete="new-password" minLength={10} maxLength={512} required value={password} onChange={e => setPassword(e.target.value)} /></>}
      {error && <p className="auth-feedback auth-error" role="alert">{error}</p>}
      <button className="button button-primary auth-submit" disabled={busy}>{busy ? 'Please wait…' : step === 'email' ? 'Send code' : step === 'code' ? 'Verify email' : 'Save password'}</button>
    </form>
    <Link className="auth-home-link" to="/login">Back to sign in</Link>
  </section></main>;
}
