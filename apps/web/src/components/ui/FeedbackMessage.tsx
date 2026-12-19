import type { HTMLAttributes, ReactNode } from 'react';

interface FeedbackMessageProps extends Omit<HTMLAttributes<HTMLParagraphElement>, 'children'> {
  tone: 'success' | 'error' | 'info';
  children: ReactNode;
}

export function FeedbackMessage({ tone, children, className = '', ...props }: FeedbackMessageProps) {
  const role = tone === 'error' ? 'alert' : 'status';
  return (
    <p {...props} className={`ui-feedback ui-feedback-${tone} ${className}`.trim()} role={role} aria-atomic="true">
      {children}
    </p>
  );
}
