import SponsorSlot from '../components/SponsorSlot'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { Copy, Check, KeyRound, Gauge, ExternalLink, BookOpen, ChevronRight, Trophy } from 'lucide-react'
import { useDevAuth } from '../contexts/DevAuthContext'

const API_BASE = 'https://api.exploreyc.com/api/v1'

type Param = { name: string; type: string; required?: boolean; def?: string; desc: string }
type Endpoint = {
  id: string
  method: string
  path: string
  summary: string
  params?: Param[]
  request: string
  response: string
}

// A trimmed company object shared by several examples
const COMPANY = `{
  "id": 2000373009,
  "source": "a16z",
  "source_id": "373009",
  "name": "11x",
  "slug": "11x",
  "website": "https://www.11x.ai/",
  "one_liner": "AI digital workers for revenue teams.",
  "status": "Active",
  "stage": "Venture",
  "industry": null,
  "batch": null,
  "country": null,
  "founders": null,
  "exit_type": null,
  "ticker_symbol": null,
  "small_logo_thumb_url": "https://d1lamhf6l6yk6d.cloudfront.net/.../11x.svg",
  "created_at": "2026-07-06T08:49:28Z"
}`

const ENDPOINTS: Endpoint[] = [
  {
    id: 'companies',
    method: 'GET',
    path: '/companies',
    summary: 'List and filter companies across all tracked sources (YC, a16z, Speedrun, Antler, 20VC, Product Hunt, Hacker News, Techstars).',
    params: [
      { name: 'source', type: 'string', def: 'all', desc: "'all', 'yc', 'a16z', 'speedrun', 'antler', '20vc', 'producthunt', 'hackernews', 'techstars'." },
      { name: 'limit', type: 'integer', def: '50', desc: 'Page size, 1–100.' },
      { name: 'offset', type: 'integer', def: '0', desc: 'Rows to skip (pagination).' },
      { name: 'batch', type: 'string', desc: 'YC batch, e.g. "Winter 2024".' },
      { name: 'industry', type: 'string', desc: 'Exact industry match.' },
      { name: 'country', type: 'string', desc: 'Exact country match.' },
      { name: 'is_hiring', type: 'boolean', desc: 'Only companies currently hiring.' },
      { name: 'top_company', type: 'boolean', desc: 'Only YC "top companies".' },
      { name: 'search', type: 'string', desc: 'Substring match on name / description.' },
    ],
    request: `curl -H "Authorization: Bearer YOUR_API_KEY" \\
  "${API_BASE}/companies?source=a16z&limit=2"`,
    response: `{
  "companies": [
    ${COMPANY.split('\n').join('\n    ')},
    { "id": 2000371459, "source": "a16z", "name": "Accolade",
      "status": "Acquired", "stage": "M&A", "exit_type": "M&A",
      "acquirer": "Transcarent", "founders": null, "created_at": "2026-07-06T08:49:28Z" }
  ],
  "total": 849,
  "limit": 2,
  "offset": 0,
  "has_more": true
}`,
  },
  {
    id: 'company-id',
    method: 'GET',
    path: '/companies/{id}',
    summary: 'Fetch a single company by its numeric id. Returns 404 if not found.',
    params: [{ name: 'id', type: 'integer (path)', required: true, desc: 'The company id from a list/search response.' }],
    request: `curl -H "Authorization: Bearer YOUR_API_KEY" \\
  "${API_BASE}/companies/2000373009"`,
    response: COMPANY,
  },
  {
    id: 'company-slug',
    method: 'GET',
    path: '/companies/{slug}',
    summary: 'Fetch a single company by slug (the human-readable url segment).',
    params: [{ name: 'slug', type: 'string (path)', required: true, desc: 'e.g. "11x", "pagerduty".' }],
    request: `curl -H "Authorization: Bearer YOUR_API_KEY" \\
  "${API_BASE}/companies/slug/11x"`,
    response: COMPANY,
  },
  {
    id: 'search',
    method: 'GET',
    path: '/search',
    summary: 'Full-text search over company name, one-liner, and description.',
    params: [
      { name: 'q', type: 'string', required: true, desc: 'The search query.' },
      { name: 'limit', type: 'integer', def: '50', desc: 'Page size, 1–100.' },
      { name: 'offset', type: 'integer', def: '0', desc: 'Pagination offset.' },
      { name: 'source', type: 'string', def: 'all', desc: "'yc', 'a16z', or 'all'." },
    ],
    request: `curl -H "Authorization: Bearer YOUR_API_KEY" \\
  "${API_BASE}/search?q=fintech&limit=10"`,
    response: `{
  "companies": [ { "id": 15231, "source": "yc", "name": "Stripe",
    "one_liner": "Payments infrastructure for the internet.",
    "batch": "Summer 2009", "industry": "Fintech", "status": "Active" } ],
  "total": 214,
  "limit": 10,
  "offset": 0,
  "has_more": true
}`,
  },
  {
    id: 'founders',
    method: 'GET',
    path: '/founders',
    summary: 'Ranked Y Combinator founder leaderboards — the people behind the companies.',
    params: [
      { name: 'metric', type: 'string', def: 'funded', desc: "'funded', 'serial', 'exits', or 'unicorns'." },
      { name: 'batch', type: 'string', desc: 'Filter to a YC batch, e.g. "Winter 2012".' },
      { name: 'limit', type: 'integer', def: '50', desc: 'Page size, 1–100.' },
      { name: 'offset', type: 'integer', def: '0', desc: 'Pagination offset.' },
    ],
    request: `curl -H "Authorization: Bearer YOUR_API_KEY" \\
  "${API_BASE}/founders?metric=funded&limit=3"`,
    response: `{
  "founders": [
    { "rank": 1,
      "founder": { "slug": "patrick-collison-16587", "full_name": "Patrick Collison",
        "title": "Founder/CEO", "avatar_url": "https://…/founder-avatars/16587.jpg",
        "linkedin_url": "https://linkedin.com/in/patrickcollison" },
      "stats": { "companies_count": 1, "batches": ["Summer 2009"],
        "total_funding_usd": 9400000000, "max_valuation_usd": 159000000000,
        "has_unicorn": true, "is_repeat_founder": false } }
  ],
  "metric": "funded",
  "total": 968,
  "limit": 3,
  "offset": 0,
  "has_more": true
}`,
  },
  {
    id: 'founder-slug',
    method: 'GET',
    path: '/founders/{slug}',
    summary: 'One founder: derived stats, the YC companies they built, every leaderboard rank, and enrichment.',
    params: [{ name: 'slug', type: 'string (path)', required: true, desc: 'e.g. "patrick-collison-16587".' }],
    request: `curl -H "Authorization: Bearer YOUR_API_KEY" \\
  "${API_BASE}/founders/patrick-collison-16587"`,
    response: `{
  "founder": { "slug": "patrick-collison-16587", "full_name": "Patrick Collison", "title": "Founder/CEO" },
  "stats": { "companies_count": 1, "total_funding_usd": 9400000000, "has_unicorn": true },
  "companies": [ { "slug": "stripe", "name": "Stripe", "batch": "Summer 2009",
    "funding_total_usd": 9400000000 } ],
  "ranks": [ { "metric": "funded", "rank": 1 }, { "metric": "unicorns", "rank": 4 } ],
  "enrichment": { "education": [ { "school": "MIT", "degree": null } ],
    "notable_exits": [], "citations": ["https://…"] }
}`,
  },
  {
    id: 'stats',
    method: 'GET',
    path: '/stats',
    summary: 'Aggregate portfolio stats: totals and counts by batch / industry / country / status.',
    request: `curl -H "Authorization: Bearer YOUR_API_KEY" "${API_BASE}/stats"`,
    response: `{
  "total_companies": 5017,
  "hiring": 1188,
  "by_batch": { "Summer 2024": 253, "Winter 2024": 241, "Summer 2023": 238 },
  "by_industry": { "B2B": 1402, "Fintech": 523, "Healthcare": 388 },
  "by_country": { "United States": 3901, "United Kingdom": 214 },
  "by_status": { "Active": 4610, "Acquired": 301, "Public": 106 }
}`,
  },
  {
    id: 'sources',
    method: 'GET',
    path: '/sources',
    summary: 'The incubators / VCs available in the dataset, with company counts.',
    request: `curl -H "Authorization: Bearer YOUR_API_KEY" "${API_BASE}/sources"`,
    response: `{
  "sources": [
    { "key": "yc",   "display_name": "Y Combinator", "count": 6017 },
    { "key": "a16z", "display_name": "Andreessen Horowitz (a16z)", "count": 849 }
  ]
}`,
  },
  {
    id: 'batches',
    method: 'GET',
    path: '/batches',
    summary: 'Distinct YC batch names (most recent first).',
    request: `curl -H "Authorization: Bearer YOUR_API_KEY" "${API_BASE}/batches"`,
    response: `{ "batches": ["Summer 2024", "Winter 2024", "Summer 2023", "Winter 2023"] }`,
  },
  {
    id: 'industries',
    method: 'GET',
    path: '/industries',
    summary: 'Distinct industry values you can pass to the `industry` filter.',
    request: `curl -H "Authorization: Bearer YOUR_API_KEY" "${API_BASE}/industries"`,
    response: `{ "industries": ["B2B", "Consumer", "Education", "Fintech", "Healthcare"] }`,
  },
  {
    id: 'countries',
    method: 'GET',
    path: '/countries',
    summary: 'Distinct country values you can pass to the `country` filter.',
    request: `curl -H "Authorization: Bearer YOUR_API_KEY" "${API_BASE}/countries"`,
    response: `{ "countries": ["United States", "United Kingdom", "Canada", "India"] }`,
  },
  {
    id: 'map',
    method: 'GET',
    path: '/map',
    summary: 'Geo-located companies (only those with lat/lng), for map views.',
    params: [
      { name: 'batch', type: 'string', desc: 'Restrict to a YC batch.' },
      { name: 'is_hiring', type: 'boolean', desc: 'Only companies currently hiring.' },
    ],
    request: `curl -H "Authorization: Bearer YOUR_API_KEY" \\
  "${API_BASE}/map?is_hiring=true"`,
    response: `{
  "companies": [
    { "id": 15231, "name": "Stripe", "slug": "stripe",
      "latitude": 37.7749, "longitude": -122.4194,
      "batch": "Summer 2009", "is_hiring": true } ],
  "total": 4231
}`,
  },
  {
    id: 'wrapped',
    method: 'GET',
    path: '/batch/{name}/wrapped',
    summary: '"Wrapped"-style analytics for a single YC batch.',
    params: [{ name: 'name', type: 'string (path)', required: true, desc: 'URL-encoded batch, e.g. "Summer%202024".' }],
    request: `curl -H "Authorization: Bearer YOUR_API_KEY" \\
  "${API_BASE}/batch/Summer%202024/wrapped"`,
    response: `{
  "batch": "Summer 2024",
  "total_companies": 253,
  "hiring_count": 61,
  "hiring_percentage": 24.1,
  "avg_team_size": 4.2,
  "top_industries": [ { "name": "B2B", "count": 120, "percentage": 47.4 } ],
  "top_countries": [ { "name": "United States", "count": 180, "percentage": 71.1 } ],
  "fun_fact": "24% of this batch is already hiring."
}`,
  },
]

function Terminal({ title, children, className = '' }: { title: string; children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-lg border border-border bg-[#111317] text-zinc-100 overflow-hidden ${className}`}>
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-white/10">
        <span className="text-xs font-mono text-zinc-400 truncate">{title}</span>
      </div>
      <div className="p-3.5 font-mono text-[12.5px]">{children}</div>
    </div>
  )
}

function CopyBtn({ value }: { value: string }) {
  const [c, setC] = useState(false)
  return (
    <button
      onClick={() => { navigator.clipboard.writeText(value); setC(true); setTimeout(() => setC(false), 1200) }}
      className="inline-flex items-center gap-1 font-mono text-xs text-zinc-400 hover:text-white transition-colors shrink-0"
    >
      {c ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
      {c ? 'Copied' : 'Copy'}
    </button>
  )
}

function EndpointCard({ e }: { e: Endpoint }) {
  const [open, setOpen] = useState(false)
  return (
    <div id={`ep-${e.id}`} className="border border-border rounded-xl overflow-hidden scroll-mt-6 bg-card">
      <button onClick={() => setOpen((o) => !o)} className="w-full flex items-center gap-3 px-4 py-3.5 hover:bg-muted/40 transition-colors text-left">
        <ChevronRight className={`h-4 w-4 flex-shrink-0 text-muted-foreground transition-transform ${open ? 'rotate-90' : ''}`} />
        <span className="text-[11px] font-semibold font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 flex-shrink-0">{e.method}</span>
        <code className="font-mono text-sm text-foreground flex-shrink-0">{e.path}</code>
        <span className="text-sm text-muted-foreground truncate hidden sm:block">{e.summary}</span>
      </button>

      {open && (
        <div className="border-t border-border p-4 grid grid-cols-1 xl:grid-cols-2 gap-4">
          {/* Left: description + params */}
          <div>
            <p className="text-sm text-muted-foreground mb-3 leading-relaxed">{e.summary}</p>
            {e.params ? (
              <div className="border border-border rounded-lg overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-muted/40 text-left text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 font-medium">Param</th>
                      <th className="px-3 py-2 font-medium">Type</th>
                      <th className="px-3 py-2 font-medium">Description</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {e.params.map((p) => (
                      <tr key={p.name}>
                        <td className="px-3 py-2 font-mono whitespace-nowrap">
                          <span className="text-[var(--w-accent-ink)]">{p.name}</span>
                          {p.required && <span className="ml-1 text-destructive text-[10px]">*</span>}
                        </td>
                        <td className="px-3 py-2 font-mono text-muted-foreground whitespace-nowrap">
                          {p.type}{p.def && <span className="text-muted-foreground/70"> = {p.def}</span>}
                        </td>
                        <td className="px-3 py-2 text-muted-foreground">{p.desc}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">No parameters.</p>
            )}
          </div>

          {/* Right: example request + response */}
          <div className="space-y-3 min-w-0">
            <Terminal title="request — bash">
              <div className="flex items-start justify-between gap-2">
                <pre className="overflow-x-auto text-emerald-300 leading-relaxed"><code>{e.request}</code></pre>
                <CopyBtn value={e.request} />
              </div>
            </Terminal>
            <Terminal title="200 response — json">
              <div className="flex items-start justify-between gap-2">
                <pre className="overflow-x-auto text-zinc-200 leading-relaxed max-h-80"><code>{e.response}</code></pre>
                <CopyBtn value={e.response} />
              </div>
            </Terminal>
          </div>
        </div>
      )}
    </div>
  )
}

export function ApiDocsPage() {
  const { user } = useDevAuth()
  const nav = [
    { id: 'overview', label: 'Overview' },
    { id: 'auth', label: 'Authentication' },
    { id: 'ratelimits', label: 'Rate limits' },
    { id: 'errors', label: 'Errors' },
  ]

  return (
    <>
      <Helmet>
        <title>Startup Data REST API — Y Combinator, a16z, Antler, 20VC &amp; Product Hunt | ExploreYC</title>
        <meta
          name="description"
          content="Free, open-source REST API for startup data across Y Combinator, a16z, Speedrun, Antler, 20VC, Product Hunt and Hacker News. Endpoints for companies, search, stats, batches and maps — JSON over HTTPS with API-key auth."
        />
        <link rel="canonical" href="https://exploreyc.com/api-docs" />
        <meta property="og:title" content="Startup Data REST API — ExploreYC" />
        <meta property="og:description" content="Public REST API over YC, a16z, Speedrun, Antler, 20VC, Product Hunt & Hacker News company data. JSON, API-key auth, free tier." />
        <meta property="og:url" content="https://exploreyc.com/api-docs" />
        <script type="application/ld+json">
          {JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'SoftwareApplication',
            name: 'ExploreYC API',
            applicationCategory: 'DeveloperApplication',
            operatingSystem: 'Any',
            url: 'https://exploreyc.com/api-docs',
            description:
              'Free, open-source REST API for startup data across Y Combinator, a16z, Speedrun, Antler, 20VC, Product Hunt and Hacker News. Companies, search, stats, batches, industries, countries and maps — JSON over HTTPS with API-key authentication.',
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
            featureList: [
              'GET /companies — list & filter companies',
              'GET /search — full-text company search',
              'GET /founders — YC founder leaderboards (funding, exits, unicorns)',
              'GET /stats — portfolio statistics',
              'GET /map — geo-located companies',
              'Sources: Y Combinator, a16z, Speedrun, Antler, 20VC, Product Hunt, Hacker News, Techstars',
            ],
          })}
        </script>
      </Helmet>
      <div className="relative min-h-screen bg-background overflow-x-hidden font-sans">
        <div className="relative mx-auto max-w-[1400px] px-4 lg:px-8 py-8">
          <div className="grid grid-cols-1 lg:grid-cols-[220px_minmax(0,1fr)] gap-8">

            {/* Sticky sidebar */}
            <aside className="hidden lg:block">
              <div className="sticky top-20 text-sm space-y-4">
                <div className="text-base font-semibold tracking-tight">
                  API Reference
                </div>
                <div className="space-y-0.5">
                  {nav.map((n) => (
                    <a key={n.id} href={`#${n.id}`} className="block px-2 py-1 text-muted-foreground hover:text-[var(--w-accent-ink)] transition-colors">{n.label}</a>
                  ))}
                </div>
                <div>
                  <div className="px-2 text-xs font-semibold text-foreground mb-1">Endpoints</div>
                  <div className="space-y-0.5">
                    {ENDPOINTS.map((e) => (
                      <a key={e.id} href={`#ep-${e.id}`} className="flex items-center gap-2 px-2 py-1 text-muted-foreground hover:text-[var(--w-accent-ink)] transition-colors">
                        <span className="font-mono text-[10px] text-emerald-700 dark:text-emerald-400 w-7">{e.method}</span>
                        <code className="font-mono text-xs truncate">{e.path}</code>
                      </a>
                    ))}
                  </div>
                </div>
                <Link
                  to={user ? '/dashboard' : '/signup'}
                  className="flex items-center justify-center gap-2 px-3 py-2 bg-[#ff6600] hover:bg-[#ff8030] text-black text-xs font-semibold rounded-md transition-colors"
                >
                  <KeyRound className="h-3.5 w-3.5" /> {user ? 'Your keys' : 'Get an API key'}
                </Link>
              </div>
            </aside>

            {/* Main content */}
            <main className="min-w-0 space-y-10">
              {/* Overview */}
              <section id="overview" className="scroll-mt-6">
                <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight mb-2">ExploreYC API</h1>
                <p className="text-muted-foreground max-w-2xl mb-5 leading-relaxed">
                  A read-only REST API over Y Combinator, a16z, Speedrun, Antler, 20VC, Product Hunt, and
                  Hacker News portfolio companies — funding, stage, exits, founders, and more. JSON over HTTPS.
                  Free tier is 100 calls/day, shared with MCP tool calls made with your key.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Link
                    to={user ? '/dashboard' : '/signup'}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-[#ff6600] hover:bg-[#ff8030] text-black text-sm font-semibold rounded-md transition-colors"
                  >
                    <KeyRound className="h-4 w-4" /> {user ? 'Your dashboard — keys & usage' : 'Get your free API key'}
                  </Link>
                  <Link to="/mcp" className="rounded-md border border-border px-3.5 py-2 text-sm font-medium hover:bg-muted transition-colors">
                    Connect via MCP
                  </Link>
                  <a
                    href={`${API_BASE}/docs`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-3.5 py-2 border border-border text-sm font-medium rounded-md hover:bg-muted transition-colors"
                  >
                    <BookOpen className="h-4 w-4" /> Interactive Swagger <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
                <SponsorSlot placement="api" />
                {user && (
                  <div className="mt-4 inline-flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-border bg-muted/20 px-3.5 py-2 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      {user.email}
                    </span>
                    <span>Plan: <span className="text-[var(--w-accent-ink)] font-medium capitalize">{user.plan}</span></span>
                    <span>Quota: <span className="font-mono tabular-nums">{user.daily_limit == null ? '∞' : `${user.daily_limit.toLocaleString()}/day`}</span></span>
                    <Link to="/dashboard" className="text-[var(--w-accent-ink)] font-medium hover:underline">Usage →</Link>
                  </div>
                )}
                <div className="mt-4">
                  <Terminal title="base url">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-emerald-300">{API_BASE}</span><CopyBtn value={API_BASE} />
                    </div>
                  </Terminal>
                </div>

                {/* New: founder leaderboards anchor */}
                <Link
                  to="/founders/leaderboard"
                  className="mt-4 group flex flex-col sm:flex-row sm:items-center items-start gap-3 rounded-xl border border-border bg-muted/20 px-4 py-3.5 transition-colors hover:border-foreground/30"
                >
                  <img src="/yc-logo.png" alt="Y Combinator" className="h-9 w-9 shrink-0 rounded-md" />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold">
                      New: <span className="text-[var(--w-accent-ink)]">Founder Leaderboards</span> — 968 YC founders ranked by funding, exits &amp; more.
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      Pull them with <code className="font-mono text-[var(--w-accent-ink)]">GET /founders</code>, or see the interactive board live.
                    </div>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-[#ff6600] px-3 py-2 text-xs font-semibold text-black transition-colors group-hover:bg-[#ff8030]">
                    <Trophy className="h-3.5 w-3.5" /> See the leaderboard
                    <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              </section>

              {/* Auth */}
              <section id="auth" className="scroll-mt-6">
                <h2 className="text-xl font-semibold tracking-tight mb-2 flex items-center gap-2">
                  <KeyRound className="h-5 w-5 text-[var(--w-accent-ink)]" /> Authentication
                </h2>
                <p className="text-sm text-muted-foreground mb-3 max-w-2xl leading-relaxed">
                  Every request needs your API key as a bearer token (or the <code className="font-mono text-xs text-[var(--w-accent-ink)]">X-API-Key</code> header).
                  Missing, invalid, or revoked keys return <code className="font-mono text-xs">401</code>.{' '}
                  {user ? <>Grab yours from the <Link to="/dashboard" className="text-[var(--w-accent-ink)] font-medium hover:underline">dashboard</Link>.</>
                        : <><Link to="/signup" className="text-[var(--w-accent-ink)] font-medium hover:underline">Sign up</Link> to get one.</>}
                </p>
                <Terminal title="auth header">
                  <span className="text-zinc-200">Authorization: Bearer <span className="text-emerald-300">eyc_live_…</span></span>
                </Terminal>
              </section>

              {/* Rate limits */}
              <section id="ratelimits" className="scroll-mt-6">
                <h2 className="text-xl font-semibold tracking-tight mb-2 flex items-center gap-2">
                  <Gauge className="h-5 w-5 text-[var(--w-accent-ink)]" /> Rate limits
                </h2>
                <p className="text-sm text-muted-foreground mb-3 max-w-2xl leading-relaxed">
                  Enforced per key on a rolling 24h window. Every response includes{' '}
                  <code className="font-mono text-xs text-[var(--w-accent-ink)]">X-RateLimit-Limit</code>,{' '}
                  <code className="font-mono text-xs text-[var(--w-accent-ink)]">X-RateLimit-Remaining</code>, and{' '}
                  <code className="font-mono text-xs text-[var(--w-accent-ink)]">X-RateLimit-Reset</code>.
                  Over the limit returns <code className="font-mono text-xs">429</code> with a{' '}
                  <code className="font-mono text-xs text-[var(--w-accent-ink)]">Retry-After</code> header.
                </p>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="border border-border rounded-xl overflow-hidden bg-card">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/40 text-left text-muted-foreground text-xs">
                        <tr>
                          <th className="px-3.5 py-2.5 font-medium">Plan</th>
                          <th className="px-3.5 py-2.5 font-medium">Limit</th>
                          <th className="px-3.5 py-2.5 font-medium">Price</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        <tr>
                          <td className="px-3.5 py-2.5 font-medium">Free</td>
                          <td className="px-3.5 py-2.5 font-mono tabular-nums text-[var(--w-accent-ink)]">5 / day</td>
                          <td className="px-3.5 py-2.5 font-mono tabular-nums text-muted-foreground">$0</td>
                        </tr>
                        <tr>
                          <td className="px-3.5 py-2.5 font-medium">Pro</td>
                          <td className="px-3.5 py-2.5 font-mono tabular-nums text-[var(--w-accent-ink)]">500 / day</td>
                          <td className="px-3.5 py-2.5 font-mono tabular-nums text-muted-foreground">$50/mo</td>
                        </tr>
                        <tr>
                          <td className="px-3.5 py-2.5 font-medium">Max</td>
                          <td className="px-3.5 py-2.5 font-mono tabular-nums text-[var(--w-accent-ink)]">5,000 / day</td>
                          <td className="px-3.5 py-2.5 font-mono tabular-nums text-muted-foreground">$500/mo</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  <Terminal title="429 response — json">
                    <pre className="text-zinc-200 leading-relaxed"><code>{`Retry-After: 82800
X-RateLimit-Remaining: 0

{ "detail": "Rate limit exceeded for
  your plan. Upgrade for a higher limit." }`}</code></pre>
                  </Terminal>
                </div>
                <p className="mt-4 text-sm text-muted-foreground">
                  Upgrade with a monthly Stripe subscription from your{' '}
                  <Link to={user ? '/dashboard' : '/signup'} className="text-[var(--w-accent-ink)] font-medium hover:underline">dashboard</Link>
                  {' '}— cancel anytime.
                </p>
              </section>

              {/* Errors */}
              <section id="errors" className="scroll-mt-6">
                <h2 className="text-xl font-semibold tracking-tight mb-3">Errors</h2>
                <div className="border border-border rounded-xl overflow-hidden max-w-2xl bg-card">
                  <table className="w-full text-sm">
                    <tbody className="divide-y divide-border">
                      <tr><td className="px-3.5 py-2.5 font-mono tabular-nums text-[var(--w-accent-ink)] w-20">401</td><td className="px-3.5 py-2.5 text-muted-foreground">Missing, invalid, or revoked API key.</td></tr>
                      <tr><td className="px-3.5 py-2.5 font-mono tabular-nums text-[var(--w-accent-ink)] w-20">404</td><td className="px-3.5 py-2.5 text-muted-foreground">Company or batch not found.</td></tr>
                      <tr><td className="px-3.5 py-2.5 font-mono tabular-nums text-[var(--w-accent-ink)] w-20">422</td><td className="px-3.5 py-2.5 text-muted-foreground">Invalid query parameter.</td></tr>
                      <tr><td className="px-3.5 py-2.5 font-mono tabular-nums text-[var(--w-accent-ink)] w-20">429</td><td className="px-3.5 py-2.5 text-muted-foreground">Rate limit exceeded — see <code className="font-mono text-xs">Retry-After</code>.</td></tr>
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Endpoints */}
              <section className="scroll-mt-6">
                <h2 className="text-xl font-semibold tracking-tight mb-3 flex items-baseline gap-2">
                  <span>Endpoints</span>
                  <span className="text-xs font-normal text-muted-foreground">Click to expand</span>
                </h2>
                <div className="space-y-2.5">
                  {ENDPOINTS.map((e) => <EndpointCard key={e.id} e={e} />)}
                </div>
              </section>
            </main>
          </div>
        </div>
      </div>
    </>
  )
}
