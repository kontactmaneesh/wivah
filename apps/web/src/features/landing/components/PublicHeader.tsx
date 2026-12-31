import { Link } from 'react-router-dom';
import { Icon } from '../../dashboard/components/Icon';
import { ActionButton } from '../../../components/ui/ActionButton';
import { scrollToPageSection } from '../landing.utils';

export function PublicHeader({ showSectionNavigation = false }: { showSectionNavigation?: boolean }) {
  return (
    <header className="public-header">
      <Link className="brand" to="/" aria-label="Wivaah home">
        <span className="brand-mark" aria-hidden="true"><Icon name="heart" size={17} /></span>
        <span className="brand-copy"><strong>Wivaah</strong><small>Curated Matrimony</small></span>
      </Link>
      {showSectionNavigation && (
        <nav className="public-nav" aria-label="Main navigation">
          <ActionButton variant="outline" type="button" onClick={() => scrollToPageSection('browse')}>Browse Profiles</ActionButton>
          <ActionButton variant="outline" type="button" onClick={() => scrollToPageSection('how-it-works')}>How It Works</ActionButton>
          <ActionButton variant="outline" type="button" onClick={() => scrollToPageSection('trust')}>Trust &amp; Safety</ActionButton>
        </nav>
      )}
      <div className="public-header-actions">
        <Link className="button button-outline" to="/login">Login</Link>
        <Link className="button button-primary" to="/register">Register Free</Link>
      </div>
    </header>
  );
}
