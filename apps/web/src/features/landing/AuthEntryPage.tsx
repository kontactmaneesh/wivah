import { Link } from 'react-router-dom';
import { Icon } from '../dashboard/components/Icon';

export function AuthEntryPage({ mode }: { mode: 'login' | 'register' }) {
  const isRegister = mode === 'register';

  return (
    <main className="public-message-page">
      <div className="public-message-card">
        <Link className="brand auth-brand" to="/" aria-label="Wivah home">
          <span className="brand-mark" aria-hidden="true"><Icon name="heart" size={17} /></span>
          <span className="brand-copy"><strong>Wivah</strong><small>Curated Matrimony</small></span>
        </Link>
        <span className="detail-kicker">Member access</span>
        <h1>{isRegister ? 'Create your Wivah account' : 'Welcome back'}</h1>
        <p>{isRegister ? 'Registration and email verification will be available in the separate authentication step.' : 'Member sign-in will be available in the separate authentication step.'}</p>
        <Link className="button button-primary" to="/">Back to public homepage</Link>
        <div className="auth-switch">{isRegister ? 'Already registered?' : 'New to Wivah?'} <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Login' : 'Register free'}</Link></div>
      </div>
    </main>
  );
}
