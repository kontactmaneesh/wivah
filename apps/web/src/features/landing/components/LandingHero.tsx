import { Link } from 'react-router-dom';
import { Icon } from '../../dashboard/components/Icon';
import { scrollToPageSection } from '../landing.utils';

export function LandingHero() {
  return (
    <section className="landing-hero page-width" aria-labelledby="hero-heading">
      <div className="landing-hero-copy">
        <span className="trust-chip"><span aria-hidden="true">✓</span> Thoughtful profiles for individuals &amp; families</span>
        <h1 id="hero-heading">Meaningful partnerships, rooted in trust and family values.</h1>
        <p>Explore public Indian matrimonial profiles as a guest. Create an account when you are ready to connect.</p>
        <div className="hero-actions">
          <Link className="button button-primary" to="/register">Register for Free <Icon name="arrow" size={15} /></Link>
          <button className="button button-outline" type="button" onClick={() => scrollToPageSection('browse')}>Browse as Guest</button>
        </div>
      </div>
      <div className="landing-hero-image" role="img" aria-label="Indian wedding couple smiling together">
        <span className="hero-image-caption">A thoughtful beginning</span>
      </div>
    </section>
  );
}
