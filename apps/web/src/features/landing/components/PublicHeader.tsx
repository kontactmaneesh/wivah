import { Link } from 'react-router-dom';
import { Icon } from '../../dashboard/components/Icon';
import { scrollToPageSection } from '../landing.utils';

export function PublicHeader({ showSectionNavigation = false }: { showSectionNavigation?: boolean }) {
  return (
    <header className="public-header">
      <Link className="brand" to="/" aria-label="Wivah home">
        <span className="brand-mark" aria-hidden="true"><Icon name="heart" size={17} /></span>
        <span className="brand-copy"><strong>Wivah</strong><small>Curated Matrimony</small></span>
      </Link>
      {showSectionNavigation && (
        <nav className="public-nav" aria-label="Main navigation">
          <button type="button" onClick={() => scrollToPageSection('browse')}>Browse Profiles</button>
          <button type="button" onClick={() => scrollToPageSection('how-it-works')}>How It Works</button>
          <button type="button" onClick={() => scrollToPageSection('trust')}>Trust &amp; Safety</button>
        </nav>
      )}
      <div className="public-header-actions">
        <Link className="button button-outline" to="/login">Login</Link>
        <Link className="button button-primary" to="/register">Register Free</Link>
      </div>
    </header>
  );
}
