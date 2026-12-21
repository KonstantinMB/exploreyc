import { Link, useLocation } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ArrowLeft, ArrowRight } from 'lucide-react';

const SUGGESTED_LINKS = [
  { to: '/', label: 'Home (ExploreYC startup explorer)' },
  { to: '/hiring', label: 'Hiring board' },
  { to: '/validator', label: 'Idea validator' },
  { to: '/analytics/batches', label: 'Batch analytics' },
  { to: '/founders', label: 'For founders' },
];

export function NotFoundPage() {
  const location = useLocation();

  return (
    <div className="min-h-screen bg-background font-sans">
      <Helmet>
        <title>404 Not Found — ExploreYC</title>
        <meta name="robots" content="noindex" />
      </Helmet>
      <div className="container mx-auto px-4 py-16 max-w-2xl">
        <div className="mb-4 flex items-center gap-2 text-sm text-muted-foreground">
          <span className="font-mono tabular-nums font-medium text-destructive">404</span>
          <span aria-hidden="true">·</span>
          <code className="rounded bg-muted px-2 py-0.5 font-mono text-xs text-foreground">
            {location.pathname}
          </code>
        </div>

        <h1 className="text-4xl font-semibold tracking-tight mb-3">
          Page not found
        </h1>
        <p className="text-muted-foreground mb-8 leading-relaxed">
          The page you're looking for doesn't exist on ExploreYC — yet.
          If you followed a link from somewhere else, it might be stale.
        </p>

        <div className="rounded-xl border border-border bg-card p-5">
          <div className="text-sm font-medium text-muted-foreground mb-3">Try one of these:</div>
          <div className="flex flex-col gap-2.5 text-sm font-medium">
            {SUGGESTED_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="inline-flex items-center gap-2 text-[var(--w-accent-ink)] hover:underline"
              >
                <ArrowRight className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            ))}
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-border">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}
