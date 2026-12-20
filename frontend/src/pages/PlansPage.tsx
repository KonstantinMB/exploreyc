import { Link } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight } from 'lucide-react'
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

const plans = [
  ['Free', '$0', '5 requests', 'Test queries and explore the dataset. Includes free web database, Terminal watchlist, and public MCP connector.'],
  ['Pro', '$50', '500 requests', 'Run scheduled research, agent workflows, and internal tools with higher daily REST API volume.'],
  ['Max', '$500', '5,000 requests', 'Power a production product or sync larger segments of the startup intelligence graph.'],
] as const

const action =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-[#ff6600] px-4 text-sm font-semibold text-black hover:bg-orange-400'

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
        Explore for free. Pay for API volume.
      </h1>
      <p className="my-6 max-w-2xl text-lg text-muted-foreground">
        Search the database, monitor companies in Terminal, and connect the public MCP server to
        Claude or ChatGPT for free. Paid plans unlock higher rolling 24-hour REST API limits.
      </p>

      <div className="mt-10 grid gap-4 md:grid-cols-3">
        {plans.map(([name, price, details, copy], i) => (
          <section key={name} className="flex flex-col rounded-xl border border-border p-6">
            <h2 className="text-lg font-semibold">{name}</h2>
            <div className="my-5 text-3xl font-semibold tracking-tight">
              {price}
              <span className="text-sm font-normal text-muted-foreground"> / month</span>
            </div>
            <span className="font-mono text-sm">{details} / 24h</span>
            <p className="mb-7 mt-3 grow text-sm leading-relaxed text-muted-foreground">{copy}</p>
            <Link className={action} to={user ? '/dashboard' : '/signup'}>
              {user ? 'Manage API plan' : i ? 'Create account' : 'Get a free key'}{' '}
              <ArrowRight size={16} />
            </Link>
          </section>
        ))}
      </div>

      <div className="mt-10 border-t border-border pt-7 text-sm leading-6 text-muted-foreground">
        <p>
          Compare the{' '}
          <Link className="underline" to="/api-docs">
            REST API
          </Link>
          ,{' '}
          <Link className="underline" to="/mcp">
            MCP connector
          </Link>
          , and{' '}
          <Link className="underline" to="/terminal">
            Startup Terminal
          </Link>
          . Looking for founder visibility?{' '}
          <Link className="underline" to="/advertise">
            See sponsored placements
          </Link>
          .
        </p>
      </div>
    </div>
  )
}
