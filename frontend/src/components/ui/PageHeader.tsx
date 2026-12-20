import { type ReactNode } from 'react';

/**
 * Shared ExploreYC 3.0 page opener: clean Inter heading, balanced wrapping,
 * muted description, and right-aligned actions that stack cleanly on mobile.
 */
export function PageHeader({
  title,
  subtitle,
  actions,
  className = '',
}: {
  /** Retained as an optional prop for caller compatibility; not rendered as an eyebrow. */
  command?: string;
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  cursor?: boolean;
  className?: string;
}) {
  return (
    <div className={`mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end ${className}`}>
      <div className="min-w-0">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl [text-wrap:balance]">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-2 max-w-2xl text-base leading-relaxed text-muted-foreground">
            {subtitle}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/**
 * Clean section opener inside a page: Inter heading, optional icon, optional action.
 */
export function SectionHeader({
  title,
  icon,
  action,
  className = '',
}: {
  title: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`mb-5 flex flex-wrap items-center justify-between gap-3 ${className}`}>
      <div className="flex items-center gap-2.5">
        {icon}
        <h2 className="text-xl font-semibold tracking-tight text-foreground">{title}</h2>
      </div>
      {action}
    </div>
  );
}
