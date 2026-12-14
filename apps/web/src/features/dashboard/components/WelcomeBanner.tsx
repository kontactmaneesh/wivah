import { Icon } from './Icon';

export function WelcomeBanner() {
  return (
    <section className="welcome-banner" aria-labelledby="welcome-title">
      <div className="welcome-copy">
        <span className="eyebrow">Your Wivah dashboard</span>
        <h1 id="welcome-title">Welcome back, Rahul!</h1>
        <p>Your journey towards a meaningful connection starts here.</p>
        <a className="button button-primary" href="#recommendations">Discover matches <Icon name="arrow" size={16} /></a>
      </div>
      <div className="welcome-art" aria-hidden="true">
        <div className="art-orbit art-orbit-one" /><div className="art-orbit art-orbit-two" /><div className="art-flower">✿</div><div className="art-vase" /><div className="art-spark art-spark-one">✦</div><div className="art-spark art-spark-two">✧</div>
      </div>
    </section>
  );
}
