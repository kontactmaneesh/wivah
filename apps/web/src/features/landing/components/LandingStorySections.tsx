import { Link } from 'react-router-dom';
import { ActionButton } from '../../../components/ui/ActionButton';
import { scrollToPageSection } from '../landing.utils';

function FeatureIcon({ children }: { children: string }) {
  return <span className="public-feature-icon" aria-hidden="true">{children}</span>;
}

export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="page-width thoughtful-path-section">
      <h2>A Thoughtful Path to Connection</h2>
      <p className="path-intro">Take your time exploring before you decide to create a profile.</p>
      <div className="path-grid">
        <article className="path-card"><FeatureIcon>⌕</FeatureIcon><h3>Browse as a Guest</h3><p>Search public profiles by category, city, age, profession, and education without an account.</p></article>
        <article className="path-card"><FeatureIcon>♙</FeatureIcon><h3>Register for Free</h3><p>Create an account when you are ready to build a profile and manage your privacy choices.</p></article>
        <article className="path-card"><FeatureIcon>♡</FeatureIcon><h3>Connect Respectfully</h3><p>Sign in to express interest. Contact details remain private under the platform's privacy rules.</p></article>
      </div>
    </section>
  );
}

export function TrustSection() {
  return (
    <section id="trust" className="page-width public-trust-section">
      <div><h2>Designed with Privacy in Mind</h2><p>Guests see only public profile information. Approved profile photos appear here only when the owner enables public preview.</p></div>
      <div className="trust-pills"><span><FeatureIcon>✓</FeatureIcon> Approved Profiles</span><span><FeatureIcon>⌑</FeatureIcon> Privacy First</span><span><FeatureIcon>♧</FeatureIcon> Family Friendly</span></div>
    </section>
  );
}

export function LandingFooter() {
  return (
    <footer className="public-footer">
      <div className="page-width public-footer-inner">
        <Link to="/" className="footer-brand">Wivaah <small>· Curated Indian Matrimony</small></Link>
        <nav aria-label="Footer navigation">
          <ActionButton variant="outline" type="button" onClick={() => scrollToPageSection('browse')}>Browse Profiles</ActionButton>
          <ActionButton variant="outline" type="button" onClick={() => scrollToPageSection('trust')}>Privacy &amp; Safety</ActionButton>
          <ActionButton variant="outline" type="button" onClick={() => scrollToPageSection('how-it-works')}>How It Works</ActionButton>
          <Link to="/dashboard">Dashboard preview</Link>
        </nav>
      </div>
    </footer>
  );
}
