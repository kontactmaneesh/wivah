import { ActionButton } from './ActionButton';

interface PaginationControlsProps {
  page: number;
  totalPages: number;
  label: string;
  onPageChange: (page: number) => void;
  className?: string;
}

/** Consistent keyboard accessible previous/next navigation for profile lists. */
export function PaginationControls({ page, totalPages, label, onPageChange, className = '' }: PaginationControlsProps) {
  if (totalPages <= 1) return null;
  return (
    <nav className={`public-pagination ${className}`.trim()} aria-label={label}>
      <ActionButton variant="outline" type="button" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>Previous</ActionButton>
      <span aria-live="polite">Page {page} of {totalPages}</span>
      <ActionButton variant="outline" type="button" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>Next</ActionButton>
    </nav>
  );
}
