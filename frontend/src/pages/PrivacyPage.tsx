import { resetConsent, useConsent } from '../lib/consent';

export function PrivacyPage() {
  const consent = useConsent();
  const status = consent === 'granted' ? 'accepted' : consent === 'denied' ? 'declined' : 'not chosen yet';

  return (
    <div className="bg-background font-sans">
      <div className="container mx-auto max-w-2xl px-4 py-10 md:py-12">
        <h1 className="mb-2 text-3xl font-semibold tracking-tight text-foreground">Privacy & cookies</h1>
        <p className="mb-8 text-muted-foreground">What ExploreYC measures, and what you control.</p>

        <div className="space-y-6 text-sm leading-relaxed text-muted-foreground">
          <section>
            <h2 className="mb-2 text-base font-semibold text-foreground">Analytics, only with your consent</h2>
            <p>
              If you accept, we load analytics to count visits and see which pages are used. If you decline,
              none of it loads. We never use this data for personalised advertising and never sell it.
            </p>
          </section>
          <section>
            <h2 className="mb-2 text-base font-semibold text-foreground">Always on, no consent needed</h2>
            <p>
              The live visitor count on the World page uses a random id kept in your tab's session storage and
              thrown away when the tab closes. No cookie, no IP address, no personal data. Your consent choice
              itself is saved in your browser so we don't ask again.
            </p>
          </section>
          <section>
            <h2 className="mb-2 text-base font-semibold text-foreground">Your choice</h2>
            <p className="mb-3">
              Current choice: <span className="font-medium text-foreground">{status}</span>.
            </p>
            <button
              type="button"
              onClick={resetConsent}
              className="rounded-lg border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
            >
              Change my choice
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
