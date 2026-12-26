import { Icon } from './Icon';

const summaryItems = [
  { label: 'Interests received', value: '12', detail: 'Awaiting your response', icon: 'mail' as const },
  { label: 'Interests sent', value: '5', detail: 'Shared with matches', icon: 'send' as const },
];

export function ActivitySummary({ savedCount }: { savedCount: number }) {
  return (
    <section id="interests" className="stats-grid" aria-label="Your activity summary">
      {summaryItems.map((item) => (
        <article className="stat-card panel" key={item.label}>
          <span className="stat-icon"><Icon name={item.icon} size={17} /></span>
          <span className="stat-label">{item.label}</span>
          <strong className="stat-value">{item.value}</strong>
          <span className="stat-detail">{item.detail}</span>
        </article>
      ))}
      <article className="stat-card panel" id="shortlisted">
        <span className="stat-icon"><Icon name="heart" size={17} /></span>
        <span className="stat-label">Shortlisted profiles</span>
        <strong className="stat-value">{savedCount}</strong>
        <span className="stat-detail">Saved for you to revisit</span>
      </article>
    </section>
  );
}
