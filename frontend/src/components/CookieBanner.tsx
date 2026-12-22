import { Link } from 'react-router-dom';
import { setConsent, useConsent } from '../lib/consent';

/**
 * Bottom consent bar: one sentence, "Learn more", Decline / Accept.
 * Shown until the visitor chooses; the footer's "Cookie settings" reopens it.
 */
export function CookieBanner() {
  const consent = useConsent();
  if (consent !== null) return null;

  return (
    <div
      role="region"
      aria-label="Cookie consent"
      className="fixed inset-x-0 bottom-0 z-[60] border-t bg-background/95 font-sans shadow-[0_-8px_24px_-12px_rgba(0,0,0,0.12)] backdrop-blur supports-[backdrop-filter]:bg-background/85"
    >
      <div className="container mx-auto flex flex-col gap-3 px-4 py-4 md:flex-row md:items-center md:justify-center md:gap-6">
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
          With your consent we use analytics to measure visits and how ExploreYC is used. We never use
          your data for personalised ads. You can change your choice any time from Cookie settings in
          the footer.{' '}
          <Link to="/privacy" className="whitespace-nowrap font-medium text-foreground underline underline-offset-4">
            Learn more
          </Link>
        </p>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => setConsent('denied')}
            className="flex-1 rounded-lg border bg-background px-5 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted md:flex-none"
          >
            Decline
          </button>
          <button
            type="button"
            onClick={() => setConsent('granted')}
            className="flex-1 rounded-lg bg-foreground px-5 py-2.5 text-sm font-medium text-background transition-opacity hover:opacity-90 md:flex-none"
          >
            Accept
          </button>
        </div>
      </div>
    </div>
  );
}
