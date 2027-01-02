import { useEffect, useState } from 'react';
import { AuthEntryPage } from './AuthEntryPage';
import { PasswordAuthPage } from './PasswordAuthPage';
import { getPasswordPilotPolicy, type PasswordPilotPolicy } from './auth.api';

type Mode = 'register' | 'login';

export function MemberAccessPage({ mode }: { mode: Mode }) {
  if (!import.meta.env.DEV) return mode === 'register'
    ? <AuthEntryPage mode="register" />
    : <PasswordAuthPage mode="login" policy={{ minPasswordLength: 10, maxPasswordLength: 128 }} production />;
  return <LocalMemberAccess mode={mode} />;
}

function LocalMemberAccess({ mode }: { mode: Mode }) {
  const [state, setState] = useState<'loading' | 'otp' | 'password' | 'error' | PasswordPilotPolicy>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getPasswordPilotPolicy(controller.signal)
      .then((policy) => { if (!controller.signal.aborted) setState(policy ?? (mode === 'login' ? 'password' : 'otp')); })
      .catch(() => { if (!controller.signal.aborted) setState('error'); });
    return () => controller.abort();
  }, [attempt]);

  if (typeof state === 'object') return <PasswordAuthPage mode={mode} policy={state} />;
  if (state === 'password') return <PasswordAuthPage mode="login" policy={{ minPasswordLength: 10, maxPasswordLength: 128 }} production />;
  if (state === 'otp') return <AuthEntryPage mode={mode} />;
  return (
    <main className="public-message-page">
      <section className="public-message-card">
        <h1>Member access</h1>
        {state === 'loading' ? <p role="status">Loading sign-in options…</p> : (
          <>
            <p role="alert">Could not connect to Wivaah. Check that the API is running.</p>
            <button className="button button-outline" type="button" onClick={() => { setState('loading'); setAttempt((current) => current + 1); }}>Try again</button>
          </>
        )}
      </section>
    </main>
  );
}
