import type { ReactNode } from 'react';
import { EmptyStateIllustration, type EmptyStateVariant } from '../graphics';

interface EmptyStateProps {
  variant?: EmptyStateVariant;
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({
  variant = 'generic',
  title,
  description,
  action,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <EmptyStateIllustration variant={variant} />
      <h3 className="mt-4 text-sm font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-slate-500">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
