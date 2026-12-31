import { Icon } from './Icon';
import { Link } from 'react-router-dom';

export function WelcomeBanner({ displayName, passwordPilot }: { displayName?: string; passwordPilot?: boolean }) {
  const firstName = displayName?.trim().split(/\s+/)[0];
  return (
    <section className="welcome-banner" aria-labelledby="welcome-title">
      <div className="welcome-copy">
        <span className="eyebrow">Your Wivaah dashboard</span>
        <h1 id="welcome-title">{firstName ? `Welcome back, ${firstName}!` : 'Welcome to Wivaah!'}</h1>
        <p>{passwordPilot ? 'Review and update your private profile draft.' : 'Your journey towards a meaningful connection starts here.'}</p>
        {passwordPilot
          ? <Link className="button button-primary" to="/member/profiles">My Profile <Icon name="arrow" size={16} /></Link>
          : <a className="button button-primary" href="#recommendations">Discover matches <Icon name="arrow" size={16} /></a>}
      </div>
      <div className="welcome-art" aria-hidden="true">
        <div className="art-orbit art-orbit-one" /><div className="art-orbit art-orbit-two" /><div className="art-flower">✿</div><div className="art-vase" /><div className="art-spark art-spark-one">✦</div><div className="art-spark art-spark-two">✧</div>
      </div>
    </section>
  );
}
