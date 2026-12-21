import { Link } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Check, Globe2 } from 'lucide-react'
import { useApp } from '../contexts/AppContext'
import { useDevAuth } from '../contexts/DevAuthContext'
import worldApi from '../lib/worldApi'

const sponsorshipPlacements = [
  {
    name: 'Global sponsor',
    price: '$249',
    cadence: 'per month',
    description:
      'Run a labeled placement across Homepage, Database, Company profiles, API docs, and World with live impression and outbound click tracking.',
  },
  {
    name: 'Homepage native strip',
    price: '$99',
    cadence: 'per month',
    description:
      'Appear in the native sponsor strip directly above the live database preview on the ExploreYC homepage.',
  },
  {
    name: 'World country sponsorship',
    price: '$99',
    cadence: 'per month',
    description:
      'Sponsor a dedicated country page on ExploreYC World alongside featured startup listings.',
  },
  {
    name: 'Database sponsored row',
    price: '$79',
    cadence: 'per month',
    description:
      'Reach founders and researchers mid-scroll inside the company directory (rendered after row 10, never mixed into organic results).',
  },
  {
    name: 'Company profile card',
    price: '$49',
    cadence: 'per month',
    description:
      'Show your labeled sponsor card on individual startup profile pages across the catalog.',
  },
  {
    name: 'API docs sponsorship',
    price: '$49',
    cadence: 'per month',
    description:
      'Reach developers integrating startup data, SDKs, and MCP tools on the API documentation page.',
  },
]

const worldListings = [
  {
    name: 'Founding startup',
    price: 'Free',
    cadence: 'first 20',
    description: 'Permanent launch plot on the 3D globe for early startups while founding slots remain.',
  },
  {
    name: 'Standard plot',
    price: '$5',
    cadence: 'once',
    description: 'A one-time payment places your logo, tagline, and outbound link at real coordinates on the globe.',
  },
  {
    name: 'Featured',
    price: '$19',
    cadence: 'per week',
    description: 'Highlight your World plot in the Featured rail and country panel for 7 days.',
  },
  {
    name: 'Featured Plus',
    price: '$49',
    cadence: 'per month',
    description: 'Keep your startup featured on ExploreYC World for 30 days with priority visibility.',
  },
]

type Plan = {
  name: string
  price: string
  calls: string
  blurb: string
  features: string[]
  highlight?: boolean
}

// One daily quota per key, shared by REST requests and MCP tool calls (backend/plans.py).
const plans: Plan[] = [
  {
    name: 'No account',
    price: '$0',
    calls: 'Free MCP · fair use',
    blurb: 'Paste the MCP URL into Claude, ChatGPT or Cursor and start asking. No sign-up.',
    features: ['Web database, World and Terminal', 'MCP connector in any assistant', 'Watchlist alerts by email or Slack'],
  },
  {
    name: 'Free',
    price: '$0',
    calls: '100 calls / day',
    blurb: 'Your own key for the REST API and a metered MCP connector you can track.',
    features: ['REST API + MCP on one key', 'Usage dashboard', 'Everything in No account'],
  },
  {
    name: 'Pro',
    price: '$50',
    calls: '2,000 calls / day',
    blurb: 'Agent workflows, scheduled research and internal tools.',
    features: ['20× the Free quota', 'REST API + MCP on one key', 'Cancel anytime from the dashboard'],
    highlight: true,
  },
  {
    name: 'Max',
    price: '$500',
    calls: '20,000 calls / day',
    blurb: 'Power a product or sync large segments of the startup graph.',
    features: ['200× the Free quota', 'REST API + MCP on one key', 'Everything in Pro'],
  },
]

const action =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-[#ff6600] px-4 text-sm font-semibold text-black hover:bg-orange-400'
const secondary =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-foreground px-4 text-sm font-semibold text-background hover:opacity-90'

export default function PlansPage({ advertise = false }: { advertise?: boolean }) {
  const { setContactFormOpen } = useApp()
  const { user } = useDevAuth()
  const title = advertise ? 'Advertise on ExploreYC' : 'ExploreYC pricing'

  const { data: audience } = useQuery({
    queryKey: ['world', 'audience'],
    queryFn: () => worldApi.getAudience().then((r) => r.data),
    enabled: advertise,
    staleTime: 60_000,
  })

  const hasReach =
    audience &&
    (audience.visitors_30d != null ||
      audience.pageviews_30d != null ||
      audience.countries_count != null ||
      audience.viewers_now > 0)

  if (advertise) {
    return (
      <div className="mx-auto max-w-6xl px-5 py-12 font-sans sm:py-20">
        <Helmet>
          <title>{title}</title>
          <link rel="canonical" href="https://exploreyc.com/advertise" />
        </Helmet>

        <h1 className="max-w-3xl text-4xl font-semibold tracking-tight sm:text-6xl">
          Reach founders, researchers, and AI builders.
        </h1>
        <p className="my-6 max-w-2xl text-lg text-muted-foreground">
          Put your product in front of high-intent startup operators with native sponsorships or a
          permanent plot on ExploreYC World. Paid placements are always clearly labeled and never
          influence organic search, database ranking, or MCP responses.
        </p>

        {hasReach && (
          <div className="mb-10 flex flex-wrap items-center gap-6 rounded-xl border border-border bg-muted/30 px-5 py-4 font-mono text-sm">
            {audience.visitors_30d != null && (
              <div>
                <span className="font-semibold text-foreground">
                  {audience.visitors_30d.toLocaleString()}
                </span>{' '}
                <span className="text-muted-foreground">
                  visitors ({audience.window_days ?? 30}d)
                </span>
              </div>
            )}
            {audience.pageviews_30d != null && (
              <div>
                <span className="font-semibold text-foreground">
                  {audience.pageviews_30d.toLocaleString()}
                </span>{' '}
                <span className="text-muted-foreground">pageviews</span>
              </div>
            )}
            {audience.countries_count != null && (
              <div>
                <span className="font-semibold text-foreground">
                  {audience.countries_count.toLocaleString()}
                  {audience.countries_capped ? '+' : ''}
                </span>{' '}
                <span className="text-muted-foreground">countries</span>
              </div>
            )}
            {audience.viewers_now > 0 && (
              <div className="text-[color:var(--w-accent-ink)]">
                {audience.viewers_now.toLocaleString()} live now
              </div>
            )}
          </div>
        )}

        <section aria-label="Sponsorship placements">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-2xl font-semibold tracking-tight">Sponsorship placements</h2>
            <p className="text-sm text-muted-foreground">
              Experimental pricing · Views and outbound clicks tracked per placement
            </p>
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {sponsorshipPlacements.map((slot) => (
              <article key={slot.name} className="flex flex-col rounded-xl border border-border p-6">
                <h3 className="text-lg font-semibold">{slot.name}</h3>
                <div className="my-4 flex items-baseline gap-1.5">
                  <span className="text-3xl font-semibold tracking-tight">{slot.price}</span>
                  <span className="text-sm text-muted-foreground">/ {slot.cadence.replace('per ', '')}</span>
                </div>
                <p className="mb-6 grow text-sm leading-relaxed text-muted-foreground">
                  {slot.description}
                </p>
                <button type="button" className={action} onClick={() => setContactFormOpen(true)}>
                  Request placement <ArrowRight size={16} />
                </button>
              </article>
            ))}
          </div>
        </section>

        <section aria-label="World listings" className="mt-14">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-2xl font-semibold tracking-tight">ExploreYC World listings</h2>
            <Link to="/world#pick" className="text-sm font-medium underline underline-offset-4">
              Choose a country on World
            </Link>
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {worldListings.map((item) => (
              <article key={item.name} className="flex flex-col rounded-xl border border-border p-5">
                <h3 className="text-base font-semibold">{item.name}</h3>
                <div className="my-3 flex items-baseline gap-1.5">
                  <span className="text-2xl font-semibold tracking-tight">{item.price}</span>
                  <span className="text-xs text-muted-foreground">{item.cadence}</span>
                </div>
                <p className="mb-5 grow text-sm leading-relaxed text-muted-foreground">
                  {item.description}
                </p>
                <Link
                  to="/world#pick"
                  className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-md border border-border px-3 text-sm font-medium hover:bg-muted"
                >
                  Claim on World <ArrowRight size={15} />
                </Link>
              </article>
            ))}
          </div>
        </section>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-7 text-sm text-muted-foreground">
          <p className="max-w-2xl leading-6">
            For sponsorship inquiries, include your product URL, target surface, and preferred
            dates. We confirm availability before booking.
          </p>
          <div className="flex flex-wrap gap-3">
            <button type="button" className={action} onClick={() => setContactFormOpen(true)}>
              Ask about availability
            </button>
            <Link
              to="/world#pick"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-border px-4 text-sm font-medium text-foreground hover:bg-muted"
            >
              Explore World <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl px-5 py-12 font-sans sm:py-20">
      <Helmet>
        <title>{title}</title>
        <link rel="canonical" href="https://exploreyc.com/pricing" />
      </Helmet>

      <h1 className="max-w-3xl text-4xl font-semibold tracking-tight sm:text-6xl">
        Free to explore. One quota for the API and MCP.
      </h1>
      <p className="my-6 max-w-2xl text-lg text-muted-foreground">
        Every REST request and every MCP tool call counts as one call against the same rolling
        24-hour limit. Start without an account, add a key when you want your own quota.
      </p>

      <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {plans.map((p) => (
          <section
            key={p.name}
            className={`relative flex flex-col rounded-xl border p-6 ${
              p.highlight ? 'border-[#ff6600] shadow-[0_0_0_1px_#ff6600,0_12px_32px_-12px_rgba(255,102,0,0.35)]' : 'border-border'
            }`}
          >
            {p.highlight && (
              <span className="absolute -top-3 left-6 rounded-full bg-[#ff6600] px-2.5 py-0.5 text-xs font-semibold text-black">
                Recommended
              </span>
            )}
            <h2 className="text-lg font-semibold">{p.name}</h2>
            <div className="mt-4 text-4xl font-semibold tracking-tight">
              {p.price}
              <span className="text-sm font-normal text-muted-foreground"> / month</span>
            </div>
            <span className="mt-2 font-mono text-sm text-foreground">{p.calls}</span>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{p.blurb}</p>
            <ul className="mb-7 mt-5 grow space-y-2 text-sm">
              {p.features.map((f) => (
                <li key={f} className="flex items-start gap-2">
                  <Check size={16} className="mt-0.5 shrink-0 text-[#ff6600]" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
            {p.name === 'No account' ? (
              <Link
                to="/mcp"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-border px-4 text-sm font-semibold hover:bg-muted"
              >
                Connect the MCP <ArrowRight size={16} />
              </Link>
            ) : (
              <Link className={p.highlight ? action : secondary} to={user ? '/dashboard' : '/signup'}>
                {user ? 'Manage plan' : p.name === 'Free' ? 'Get a free key' : `Start ${p.name}`} <ArrowRight size={16} />
              </Link>
            )}
          </section>
        ))}
      </div>

      <section aria-labelledby="metering" className="mt-14 grid gap-6 rounded-xl border border-border bg-muted/30 p-6 md:grid-cols-[1fr_1.1fr] md:p-8">
        <div>
          <h2 id="metering" className="text-xl font-semibold tracking-tight">How a call is counted</h2>
          <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-muted-foreground">
            <li><span className="font-medium text-foreground">1 REST request</span> to <code className="font-mono text-xs">/api/v1/…</code> = 1 call.</li>
            <li><span className="font-medium text-foreground">1 MCP tool call</span> (search, compare, map…) = 1 call. Connecting and listing tools is free.</li>
            <li>The window is a <span className="font-medium text-foreground">rolling 24 hours</span>; usage shows live in your dashboard.</li>
            <li>When you hit the limit, the assistant tells you why and links here. Nothing breaks silently.</li>
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold">Use your key in Claude, ChatGPT or Cursor</h3>
          <pre className="mt-3 overflow-x-auto rounded-lg bg-[#121417] p-4 font-mono text-[13px] leading-6 text-white">
            <span className="text-white/50"># MCP connector URL with your key</span>{'\n'}https://api.exploreyc.com/mcp<span className="text-[#ff914d]">?key=eyc_live_…</span>{'\n\n'}
            <span className="text-white/50"># or send it as a header</span>{'\n'}Authorization: Bearer eyc_live_…
          </pre>
        </div>
      </section>

      <section aria-labelledby="visibility" className="mt-6 flex flex-col items-start justify-between gap-5 rounded-xl border border-border p-6 sm:flex-row sm:items-center md:p-8">
        <div className="flex items-start gap-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#ff6600]/10 text-[#ff6600]">
            <Globe2 size={22} />
          </span>
          <div>
            <h2 id="visibility" className="text-xl font-semibold tracking-tight">Put your startup on the map</h2>
            <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted-foreground">
              A permanent plot on ExploreYC World from $5 once, or featured placement from $19 a week.
              Seen by founders, investors and AI builders exploring the globe.
            </p>
          </div>
        </div>
        <Link to="/world#pick" className={action}>
          Claim a plot <ArrowRight size={16} />
        </Link>
      </section>

      <div className="mt-10 border-t border-border pt-7 text-sm leading-6 text-muted-foreground">
        <p>
          Docs for the{' '}
          <Link className="underline" to="/api-docs">REST API</Link> and the{' '}
          <Link className="underline" to="/mcp">MCP connector</Link>. Reaching founders?{' '}
          <Link className="underline" to="/advertise">See sponsored placements</Link>.
        </p>
      </div>
    </div>
  )
}
