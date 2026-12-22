import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Copy,
  Search,
  Sparkles,
} from 'lucide-react'
import { ChatGptLogo, ClaudeLogo, CursorLogo, VsCodeLogo } from '../components/ui/AiClientLogos'
import { useApp } from '../contexts/AppContext'
import { DatabasePreview } from '../components/DatabasePreview'
import { HomeFaq } from '../components/HomeFaq'
import { EmailSubscription } from '../components/EmailSubscription'
import { HomeWorld, WorldShowcase } from '../components/home/HomeWorld'
import { ProductHuntBadge } from '../components/ProductHuntBadge'
import { PH_LAUNCH, productHuntEmbedSrc, productHuntLaunchState } from '../lib/productHuntLaunch'
import { LiveTrafficBadge } from '../components/LiveTrafficBadge'
import { FEATURES } from '../lib/features'
import SponsorSlot from '../components/SponsorSlot'

const searches = {
  companies: {
    label: 'Companies',
    placeholder: 'Company or keyword',
    examples: ['Stripe', 'AI agents', 'Payments'],
    url: '/database?source=all&search=',
  },
  ideas: {
    label: 'Similar startups',
    placeholder: 'Describe a startup idea',
    examples: ['AI code review', 'Dental software', 'Freelancer banking'],
    url: '/idea?q=',
  },
}

function DiscoverySearch() {
  const [mode, setMode] = useState<keyof typeof searches>('companies')
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const { placeholder, examples, url } = searches[mode]

  function submit(value: string) {
    const term = value.trim()
    if (mode === 'ideas' && term.length < 10) {
      setError('Describe your idea in at least 10 characters.')
      return
    }
    navigate(term ? url + encodeURIComponent(term) : '/database?source=all')
  }

  return (
    <form
      role="search"
      aria-label="Startup discovery"
      className="mt-7 max-w-[550px]"
      onSubmit={(event) => {
        event.preventDefault()
        submit(query)
      }}
    >
      <div className="mb-2 flex gap-5">
        {(['companies', 'ideas'] as const).map((key) => (
          <button
            type="button"
            key={key}
            aria-pressed={mode === key}
            onClick={() => {
              setMode(key)
              setError('')
            }}
            className="flex min-h-10 items-center gap-1.5 border-b-2 border-transparent text-sm font-medium text-muted-foreground hover:text-foreground aria-pressed:border-primary aria-pressed:text-foreground"
          >
            {key === 'ideas' ? <Sparkles size={15} /> : <Search size={15} />}
            {searches[key].label}
          </button>
        ))}
      </div>
      <div className="flex gap-2 rounded-lg border border-foreground/30 bg-background p-1.5 shadow-sm focus-within:ring-2 focus-within:ring-primary">
        <input
          type="search"
          placeholder={placeholder}
          aria-label={placeholder}
          value={query}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'search-error' : undefined}
          onChange={(event) => {
            setQuery(event.target.value)
            setError('')
          }}
          className="min-w-0 flex-1 bg-transparent px-2 text-base outline-none placeholder:text-muted-foreground sm:px-3"
        />
        <button
          type="submit"
          className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-md bg-[#ff6600] px-3 font-semibold text-black hover:bg-[#ff8030] sm:px-5"
        >
          {mode === 'companies' ? 'Search' : 'Find'} <ArrowRight size={17} />
        </button>
      </div>
      {error && (
        <p role="alert" id="search-error" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-x-4 text-sm">
        <span className="font-mono text-xs text-muted-foreground">Try</span>
        {examples.map((example) => (
          <button
            key={example}
            type="button"
            onClick={() => submit(example)}
            className="min-h-9 underline decoration-foreground/30 underline-offset-4 hover:decoration-primary"
          >
            {example}
          </button>
        ))}
      </div>
    </form>
  )
}

const integrations = {
  mcp: {
    label: 'MCP (Claude & ChatGPT)',
    caption: 'Streamable HTTP · 12 research tools · No API key required',
    snippet: 'https://api.exploreyc.com/mcp',
    cta: { label: 'Open MCP setup', to: '/mcp' },
    secondary: { label: 'Open Terminal', to: '/terminal' },
  },
  api: {
    label: 'REST API',
    caption: 'JSON over HTTPS · Free 100/day, Pro & Max tiers',
    snippet: 'curl -H "Authorization: Bearer YOUR_API_KEY" \\\n  "https://api.exploreyc.com/api/v1/companies?limit=10"',
    cta: { label: 'Read API docs', to: '/api-docs' },
    secondary: { label: 'View pricing', to: '/pricing' },
  },
} as const

function IntegrationsShowcase() {
  const [tab, setTab] = useState<keyof typeof integrations>('mcp')
  const [copied, setCopied] = useState(false)
  const active = integrations[tab]

  async function copySnippet() {
    try {
      await navigator.clipboard.writeText(active.snippet)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <section
      aria-label="AI integrations and developer API"
      className="mb-8 rounded-xl border border-border bg-muted/20 p-5 sm:p-6"
    >
      <div className="grid items-center gap-6 lg:grid-cols-[1fr_1.15fr]">
        <div>
          <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
            Built for founders, researchers, and AI agents
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Explore the web directory, watch companies in Terminal, or wire live startup data
            straight into Claude, ChatGPT, and your own scripts.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-4 text-sm font-medium">
            <Link to={active.cta.to} className="inline-flex items-center gap-1.5 text-[var(--w-accent-ink)] hover:underline">
              {active.cta.label} <ArrowRight size={15} />
            </Link>
            <Link to={active.secondary.to} className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground hover:underline">
              {active.secondary.label} <ArrowRight size={15} />
            </Link>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><ClaudeLogo size={14} /> Claude</span>
            <span className="inline-flex items-center gap-1.5"><ChatGptLogo size={14} /> ChatGPT</span>
            <span className="inline-flex items-center gap-1.5"><CursorLogo size={14} /> Cursor</span>
            <span className="inline-flex items-center gap-1.5"><VsCodeLogo size={14} /> VS Code</span>
          </div>
        </div>

        <div className="min-w-0 overflow-hidden rounded-lg border border-border bg-[#111317] text-zinc-100">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-3 py-2">
            <div className="flex gap-1">
              {(['mcp', 'api'] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={tab === key}
                  onClick={() => {
                    setTab(key)
                    setCopied(false)
                  }}
                  className="rounded px-2.5 py-1 font-mono text-xs text-zinc-400 transition-colors hover:text-white aria-pressed:bg-white/10 aria-pressed:text-white"
                >
                  {integrations[key].label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={copySnippet}
              className="inline-flex items-center gap-1 font-mono text-xs text-zinc-400 hover:text-white"
            >
              {copied ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <div className="p-4">
            <pre className="overflow-x-auto font-mono text-xs leading-relaxed text-emerald-300 sm:text-[13px]">
              <code>{active.snippet}</code>
            </pre>
            <p className="mt-3 border-t border-white/10 pt-2.5 font-mono text-[11px] text-zinc-400">
              {active.caption}
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

export function HomePage() {
  const { stats } = useApp()
  const metrics = [
    { label: 'Startups indexed', value: stats?.total_all_companies ?? stats?.total_companies, to: '/database?source=all' },
    { label: 'Data sources', value: stats?.by_source ? Object.keys(stats.by_source).length : undefined, to: '/database?source=all' },
    { label: 'YC batches', value: stats?.by_batch && Object.keys(stats.by_batch).length, to: '/analytics/batches' },
    { label: 'Hiring now', value: stats?.hiring, to: '/database?source=all&is_hiring=true' },
  ]

  return (
    <div className="min-h-screen bg-background text-foreground font-sans">
      <div className="container mx-auto px-4 sm:px-6">
        <div className="grid items-center gap-5 py-9 lg:grid-cols-[1fr_1.04fr] lg:gap-8 lg:py-12">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <ProductHuntBadge />
              {['live', 'recent'].includes(productHuntLaunchState()) && (
                <a href={PH_LAUNCH.url} target="_blank" rel="noopener noreferrer" className="inline-flex">
                  <img src={productHuntEmbedSrc()} alt="ExploreYC MCP on Product Hunt" width={250} height={54} className="h-[54px] w-[250px]" />
                </a>
              )}
              <LiveTrafficBadge />
            </div>

            <h1 className="mt-5 text-[clamp(2.4rem,10vw,4.6rem)] font-semibold leading-[1.02] tracking-[-0.065em] lg:text-[clamp(3.6rem,5.55vw,5.1rem)]">
              Explore the
              <br />
              startup world<span className="text-primary">.</span>
            </h1>
            <p className="mt-5 max-w-[31rem] text-base leading-relaxed text-foreground/75 sm:text-lg">
              Find competitors and track companies across Y Combinator, a16z, Speedrun, Antler, 20VC, Product Hunt and Hacker News.
            </p>
            <DiscoverySearch />
          </div>
          <HomeWorld />
        </div>

        <div className="grid grid-cols-2 divide-x divide-y border-y sm:grid-cols-4 sm:divide-y-0">
          {metrics.map(({ label, value, to }) => (
            <Link key={label} to={to} className="group min-w-0 px-3 py-4 hover:bg-muted/50 sm:px-5">
              <span className="flex items-center justify-between gap-1 font-mono text-xs text-muted-foreground">
                {label}
                <ArrowUpRight size={14} className="shrink-0 group-hover:text-[var(--w-accent-ink)]" />
              </span>
              <span className="mt-1 block font-mono text-2xl font-semibold tabular-nums tracking-tight sm:text-3xl">
                {value?.toLocaleString() ?? '—'}
              </span>
            </Link>
          ))}
        </div>

        <section aria-labelledby="features-title" className="py-8 lg:py-10">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
            <h2 id="features-title" className="text-2xl font-semibold tracking-tight sm:text-3xl">Everything in ExploreYC</h2>
            <p className="text-sm text-muted-foreground">Free to use. No sign-up for the web or the MCP.</p>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-3 lg:grid-cols-4">
            {FEATURES.map(({ path, label, blurb, icon: Icon }) => (
              <Link key={path} to={path}
                className="group relative flex flex-col gap-2 overflow-hidden rounded-xl border border-border bg-card p-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#ff6600]/60 hover:shadow-[0_10px_28px_-14px_rgba(255,102,0,0.45)] motion-reduce:hover:translate-y-0 sm:p-4">
                <span className="flex size-9 items-center justify-center rounded-lg bg-[#ff6600]/10 text-[var(--w-accent-ink)] transition-colors group-hover:bg-[#ff6600] group-hover:text-black">
                  <Icon size={18} />
                </span>
                <span className="flex items-center gap-1 text-sm font-semibold tracking-tight sm:text-base">
                  {label} <ArrowRight size={14} className="opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" />
                </span>
                <span className="text-xs leading-snug text-muted-foreground sm:text-sm">{blurb}</span>
              </Link>
            ))}
          </div>
        </section>

        <WorldShowcase />

        <IntegrationsShowcase />

        <SponsorSlot placement="home" />
        <section id="database-preview" aria-label="Database preview" className="scroll-mt-24 pb-8">
          <DatabasePreview />
          <div id="founder-leaderboards" className="mt-4 flex flex-wrap gap-x-6 gap-y-3 text-sm font-medium">
            <Link to="/founders/leaderboard" className="inline-flex items-center gap-1 hover:underline">
              Founder rankings <ArrowRight size={15} />
            </Link>
            <Link to="/analytics" className="inline-flex items-center gap-1 hover:underline">
              Batch analytics <ArrowRight size={15} />
            </Link>
            <Link to="/funding" className="inline-flex items-center gap-1 hover:underline">
              Funding <ArrowRight size={15} />
            </Link>
          </div>
        </section>

        <div className="py-8">
          <EmailSubscription />
        </div>
        <div className="border-t py-10">
          <HomeFaq />
        </div>
      </div>
    </div>
  )
}
