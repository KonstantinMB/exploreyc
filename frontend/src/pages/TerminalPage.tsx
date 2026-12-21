import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Helmet } from 'react-helmet-async'
import { Link } from 'react-router-dom'
import { ArrowUpRight, ChevronLeft, ChevronRight, Earth, GitCompareArrows, RefreshCw, Search, Star, Terminal, X } from 'lucide-react'
import { CompanyLogo } from '../components/ui/CompanyLogo'
import { WatchlistAlertsPanel } from '../components/terminal/WatchlistAlertsPanel'
import { SourceBadge, sourceLabel } from '../components/ui/SourceBadge'
import { ProductHuntBadge } from '../components/ProductHuntBadge'
import { apiClient, type Company } from '../lib/api'
import {
  changes,
  compactUSD,
  normalizeTerminalChanges,
  snapshot,
  WATCH_LIMIT,
  type Listing,
} from '../lib/terminalSignals'
import { updateWatchlist, useWatchlist } from '../lib/terminalWatchlist'
import './terminal.css'

const PAGE = 30
const polling = { refetchInterval: 300_000, staleTime: 0, refetchOnWindowFocus: true } as const
const sourceNames: Record<string, string> = { yc: 'YC', producthunt: 'PH', hackernews: 'HN', a16z: 'a16z', speedrun: 'Speedrun', antler: 'Antler', '20vc': '20VC', techstars: 'Techstars' }
const number = (n: number) => n.toLocaleString('en-US')
const time = (n: number) => n ? new Date(n).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'
const date = (d: string) => d && Number.isFinite(Date.parse(d)) ? new Date(d).toLocaleDateString() : '—'
const funding = (c: Listing) => c.funding_total_usd == null ? '—' : compactUSD.format(c.funding_total_usd)
const modes = ['Screener', 'Hiring', 'Watchlist'] as const
type Mode = typeof modes[number]

function signalAge(iso?: string): string {
  if (!iso) return ''
  const ms = Date.parse(iso)
  if (!Number.isFinite(ms)) return ''
  const diffMin = Math.max(0, Math.floor((Date.now() - ms) / 60_000))
  if (diffMin < 1) return 'now'
  if (diffMin < 60) return `${diffMin}m`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr}h`
  return `${Math.floor(diffHr / 24)}d`
}

function useMonitor() {
  const watch = useWatchlist()
  const { items, toggle: rawToggle } = watch
  const [baseline, setBaseline] = useState<Record<number, Listing>>(() =>
    Object.fromEntries(items.map(c => [c.id, c])),
  )
  const watchIds = useMemo(() => items.map(c => c.id), [items])

  const batchQuery = useQuery({
    queryKey: ['terminal', 'watch-batch', watchIds],
    queryFn: async ({ signal }) => {
      if (!watchIds.length) return [] as Listing[]
      signal.throwIfAborted()
      const payload = (await apiClient.getCompaniesBatch(watchIds)).data as
        | { companies?: Company[] }
        | Company[]
      signal.throwIfAborted()
      const list = Array.isArray(payload) ? payload : (payload.companies ?? [])
      return list.map(snapshot)
    },
    enabled: watchIds.length > 0,
    ...polling,
    gcTime: 0,
  })

  useEffect(() => {
    if (!batchQuery.data?.length) return
    updateWatchlist(batchQuery.data)
  }, [batchQuery.data, batchQuery.dataUpdatedAt])

  const fetchedById = useMemo(
    () => new Map((batchQuery.data ?? []).map(c => [c.id, c])),
    [batchQuery.data],
  )
  const latest = useMemo(
    () => items.map(c => fetchedById.get(c.id) ?? c),
    [items, fetchedById],
  )
  const signals = useMemo(
    () => latest.flatMap(c => changes(baseline[c.id] ?? c, c).map(text => ({ company: c, text }))),
    [latest, baseline],
  )

  const toggle = useCallback((company: Company | Listing) => {
    const snap = snapshot(company)
    setBaseline(prev => {
      if (company.id in prev) {
        const next = { ...prev }
        delete next[company.id]
        return next
      }
      return { ...prev, [company.id]: snap }
    })
    rawToggle(company)
  }, [rawToggle])

  return { ...watch, toggle, batchQuery, latest, signals }
}

function WatchButton({ company, watch, large = false }: {
  company: Listing, watch: ReturnType<typeof useMonitor>, large?: boolean,
}) {
  const active = watch.has(company.id)
  const disabled = watch.full && !active
  const label = disabled ? 'Watchlist full' : active ? 'Remove from watchlist' : 'Add to watchlist'
  return <button type="button" className={large ? 'tm-action' : 'tm-star'}
    disabled={disabled} aria-pressed={active} title={label} aria-label={`${label} · ${company.name}`}
    onClick={() => watch.toggle(company)}>
    <Star size={15} fill={active ? 'currentColor' : 'none'} />
    {large && (active ? 'Watching' : disabled ? 'Full' : 'Watch')}
  </button>
}

export default function TerminalPage() {
  const [mode, setMode] = useState<Mode>('Screener')
  const [source, setSource] = useState('all')
  const [topFunded, setTopFunded] = useState(false)
  const [industry, setIndustry] = useState('')
  const [input, setInput] = useState('')
  const [search, setSearch] = useState('')
  const [offset, setOffset] = useState(0)
  const [selection, select] = useState<number>()
  const searchBox = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const details = useRef<HTMLElement>(null)
  const watch = useMonitor()
  const watching = mode === 'Watchlist'

  const sources = useQuery({ queryKey: ['terminal', 'sources'], queryFn: async () => (await apiClient.getSources()).data.sources, ...polling })
  const stats = useQuery({ queryKey: ['terminal', 'stats'], queryFn: async () => (await apiClient.getStats()).data, ...polling })
  const liveChanges = useQuery({
    queryKey: ['terminal', 'changes'],
    queryFn: async () => normalizeTerminalChanges((await apiClient.getTerminalChanges(25)).data as unknown),
    ...polling,
  })
  const fundingNetwork = useQuery({
    queryKey: ['terminal', 'funding-network'],
    queryFn: async () => (await apiClient.getFundingNetwork()).data,
    ...polling,
  })

  const filters = { source, search: search || undefined, industry: industry || undefined, is_hiring: mode === 'Hiring' || undefined, offset, limit: PAGE }
  const screen = useQuery({
    queryKey: ['terminal', 'companies', filters],
    queryFn: async () => (await apiClient.getCompanies(filters)).data,
    enabled: !watching && !topFunded,
    ...polling,
  })

  const filteredFunded = useMemo(() => {
    const all = fundingNetwork.data?.companies ?? []
    const q = search.toLowerCase()
    return all.filter(c => {
      if (industry && c.industry !== industry) return false
      if (q && ![c.name, c.industry, c.batch, c.funding_stage].filter(Boolean).join(' ').toLowerCase().includes(q)) return false
      return true
    })
  }, [fundingNetwork.data, search, industry])

  const fundedSlice = useMemo(
    () => (topFunded && !watching ? filteredFunded.slice(offset, offset + PAGE) : []),
    [topFunded, watching, filteredFunded, offset],
  )
  const fundedPageIds = useMemo(() => fundedSlice.map(c => c.id), [fundedSlice])

  const fundedBatch = useQuery({
    queryKey: ['terminal', 'funded-batch', fundedPageIds],
    queryFn: async ({ signal }) => {
      if (!fundedPageIds.length) return [] as Listing[]
      signal.throwIfAborted()
      const payload = (await apiClient.getCompaniesBatch(fundedPageIds)).data as
        | { companies?: Company[] }
        | Company[]
      signal.throwIfAborted()
      const list = Array.isArray(payload) ? payload : (payload.companies ?? [])
      return list.map(snapshot)
    },
    enabled: topFunded && !watching && fundedPageIds.length > 0,
    ...polling,
  })

  const fundedRows = useMemo(() => {
    const byId = new Map((fundedBatch.data ?? []).map(c => [c.id, c]))
    return fundedSlice.map(c => byId.get(c.id) ?? snapshot({
      id: c.id,
      slug: c.slug,
      name: c.name,
      source: 'yc',
      batch: c.batch,
      country: undefined,
      all_locations: '',
      industry: c.industry,
      one_liner: c.funding_stage ? `${c.funding_stage} stage` : '',
      small_logo_thumb_url: c.logo || '',
      status: 'Active',
      is_hiring: null,
      team_size: c.employee_count ?? 0,
      funding_total_usd: c.funding_total_usd,
      updated_at: c.last_funding_date || '',
    }))
  }, [fundedSlice, fundedBatch.data])

  useEffect(() => {
    if (input.trim() === search) return
    const handle = window.setTimeout(() => {
      setSearch(input.trim())
      setOffset(0)
      select(undefined)
    }, 250)
    return () => clearTimeout(handle)
  }, [input, search])
  useEffect(() => { list.current?.scrollTo(0, 0) }, [search, offset, source, mode, industry, topFunded])
  useEffect(() => {
    function focusSearch(e: globalThis.KeyboardEvent) {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return
      if ((e.target as Element)?.closest?.('input, textarea, select, [contenteditable], [role="dialog"]')) return
      if (document.querySelector('[role="dialog"]')) return
      e.preventDefault()
      searchBox.current?.focus()
    }
    window.addEventListener('keydown', focusSearch)
    return () => window.removeEventListener('keydown', focusSearch)
  }, [])

  const rows = watching
    ? watch.latest.filter(c => [c.name, c.one_liner, c.industry].join(' ').toLowerCase().includes(search.toLowerCase()))
    : topFunded
      ? fundedRows
      : (screen.data?.companies ?? []).map(snapshot)
  const total = watching
    ? rows.length
    : topFunded
      ? filteredFunded.length
      : screen.data?.total ?? 0
  const hasMore = watching
    ? false
    : topFunded
      ? offset + PAGE < filteredFunded.length
      : Boolean(screen.data?.has_more)

  const selectedInRows = rows.find(c => c.id === selection)
  const selectedCompanyQuery = useQuery({
    queryKey: ['terminal', 'company', selection],
    queryFn: async () => snapshot((await apiClient.getCompany(selection!)).data),
    enabled: selection != null && !selectedInRows,
    staleTime: 60_000,
  })
  const current = selectedInRows ?? (selection != null ? selectedCompanyQuery.data : undefined) ?? rows[0]

  const sectors = Object.entries(stats.data?.by_industry ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 6)
  const checking = watch.batchQuery.isFetching
  const failed = watch.batchQuery.isError ? watch.items.map(c => c.name) : []
  const screenError = topFunded ? fundingNetwork.isError : screen.isError
  const screenPending = topFunded ? fundingNetwork.isPending : screen.isPending
  const screenFetching = topFunded ? (fundingNetwork.isFetching || fundedBatch.isFetching) : screen.isFetching
  const busy = checking || (!watching && screenFetching) || stats.isFetching || sources.isFetching || liveChanges.isFetching
  const mapIds = rows.map(c => c.id).join(',')
  const checkedAt = watching
    ? (watch.batchQuery.isError || !watch.items.length ? 0 : watch.batchQuery.dataUpdatedAt)
    : topFunded
      ? (fundingNetwork.isError ? 0 : (fundedBatch.dataUpdatedAt || fundingNetwork.dataUpdatedAt))
      : screen.dataUpdatedAt

  function refresh() {
    void stats.refetch()
    void sources.refetch()
    void liveChanges.refetch()
    if (!watching) {
      if (topFunded) {
        void fundingNetwork.refetch()
        if (fundedPageIds.length) void fundedBatch.refetch()
      } else {
        void screen.refetch()
      }
    }
    if (watch.items.length) void watch.batchQuery.refetch()
  }

  function browse(next: Mode, nextSource = 'all', sector = '', funded = false) {
    setMode(next)
    setSource(nextSource)
    setTopFunded(funded)
    setIndustry(sector)
    setOffset(0)
    select(undefined)
    setInput('')
    setSearch('')
  }

  function keydown(e: KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    if (e.key === 'Escape') {
      setInput('')
      setSearch('')
      setOffset(0)
      searchBox.current?.blur()
      return
    }
    const target = e.target as HTMLElement
    const inRow = Boolean(target.closest('.tm-row'))
    const isRowControl = target.matches('.tm-pick, .tm-star, .tm-row') || inRow
    if (!(target === searchBox.current || isRowControl)) return
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && rows.length) {
      e.preventDefault()
      const idx = current ? rows.findIndex(r => r.id === current.id) : -1
      const i = target === searchBox.current
        ? (e.key === 'ArrowDown' ? 0 : rows.length - 1)
        : Math.max(0, Math.min(rows.length - 1, (idx >= 0 ? idx : 0) + (e.key === 'ArrowDown' ? 1 : -1)))
      select(rows[i].id)
      const selector = target.matches('.tm-star') ? '.tm-star' : '.tm-pick'
      list.current?.querySelectorAll<HTMLButtonElement>(selector)[i]?.focus()
    }
    if (target === searchBox.current && e.key === 'Enter' && rows.length) {
      list.current?.querySelector<HTMLButtonElement>('.tm-pick')?.focus()
    }
    if (isRowControl && e.key.toLowerCase() === 'w' && current) {
      e.preventDefault()
      watch.toggle(current)
    }
  }

  function inspect(id: number) {
    select(id)
    if (window.matchMedia('(max-width: 899px)').matches) {
      requestAnimationFrame(() => details.current?.scrollIntoView({ block: 'start' }))
    }
  }

  return <div className="tm-root" onKeyDown={keydown}>
    <Helmet><title>Startup Terminal — Watchlist &amp; Live Startup Signals | ExploreYC</title></Helmet>
    <div className="tm-toolbar">
      <h1><Terminal size={20} />Startup Terminal</h1>
      <label className="tm-search">
        <Search size={16} />
        <input ref={searchBox} aria-label={watching ? 'Search watchlist' : 'Search companies'} value={input} onChange={e => setInput(e.target.value)}
          placeholder={watching ? 'Search watchlist' : 'Search companies or descriptions'} maxLength={150} />
        {input ? <button type="button" aria-label="Clear search" onClick={() => { setInput(''); setSearch(''); setOffset(0); searchBox.current?.focus() }}><X size={15} /></button> : <kbd>/</kbd>}
      </label>
      <button className="tm-sync" type="button" onClick={refresh} disabled={busy} title="Refresh results and watchlist" aria-label="Refresh results and watchlist">
        <RefreshCw size={14} />{busy ? 'Checking…' : checkedAt ? `Checked ${time(checkedAt)}` : 'Refresh'}
      </button>
      <ProductHuntBadge compact className="tm-ph" />
      <Link to="/database" className="tm-exit">Database <ArrowUpRight size={14} /></Link>
    </div>

    <nav aria-label="Source filters" className="tm-tape">
      <button aria-pressed={source === 'all' && mode === 'Screener' && !topFunded} onClick={() => browse('Screener')}>All sources <b>{stats.data?.total_all_companies?.toLocaleString('en-US') ?? '—'}</b></button>
      {sources.data?.filter(s => s.count > 0).map(s => <button key={s.key} aria-pressed={s.key === source && mode === 'Screener' && !topFunded}
        onClick={() => browse('Screener', s.key)}><SourceBadge source={s.key} />{sourceLabel(s.key)} <b>{number(s.count)}</b></button>)}
      <button className="tm-hiring" aria-pressed={source === 'all' && mode === 'Hiring' && !topFunded} onClick={() => browse('Hiring', 'all')}>Hiring <b>{stats.data ? number(stats.data.hiring) : '—'}</b></button>
      <button className="tm-funded" aria-pressed={topFunded && !watching} onClick={() => browse('Screener', 'all', industry, true)}>Top funded <b>{fundingNetwork.data ? number(fundingNetwork.data.companies.length) : '—'}</b></button>
    </nav>

    <div className="tm-grid">
      <section className="tm-panel tm-results" aria-label="Company listings">
        <div className="tm-tabs">
          {modes.map(m => <button key={m} aria-pressed={mode === m} onClick={() => browse(m, m === 'Watchlist' ? 'all' : source, industry, m === 'Watchlist' ? false : topFunded)}>
            {m}{m === 'Watchlist' && ` (${watch.items.length})`}
          </button>)}
          {!!rows.length && <Link to={`/world?ids=${mapIds}`} title="Map this page where coordinates are available" aria-label="Map this page where coordinates are available"><Earth size={15}/><span>Map page</span></Link>}
          {watch.items.length >= 2 && (
            <Link
              to={`/compare?ids=${watch.items.slice(0, 6).map(c => c.id).join(',')}`}
              title="Compare starred startups side by side"
            >
              <GitCompareArrows size={15} />
              <span>Compare ({Math.min(watch.items.length, 6)})</span>
            </Link>
          )}
        </div>
        {!!industry && <button className="tm-filter" onClick={() => setIndustry('')}>{industry} <X size={14} /></button>}
        <div className="tm-cols tm-head"><span/><span>Company</span><span>Source</span><span className="tm-sector">Industry</span><span className="tm-team">Team</span><span className="tm-funding">Funding</span><span>Hiring</span></div>
        <div className="tm-scroll" ref={list} aria-busy={watching ? checking : screenFetching}>
          {!watching && screenError && <p className="tm-note tm-alert" role="alert">Refresh failed. {rows.length ? 'Showing cached results.' : ''} <button onClick={refresh}>Retry</button></p>}
          {!watching && screenPending ? <p className="tm-note" role="status">Loading companies…</p> :
            !rows.length && (watching || !screenError) ? <p className="tm-note">
              {watching && !watch.items.length ? 'Star a company to start tracking changes here.' : 'No matches for these filters.'}{' '}
              <button onClick={() => browse('Screener')}>Browse all</button>
            </p> :
            rows.map(c => <div key={c.id} data-selected={current?.id === c.id} className="tm-row" onFocusCapture={() => select(c.id)}>
              <WatchButton company={c} watch={watch} />
              <button type="button" className="tm-cols tm-pick" aria-pressed={current?.id === c.id} onClick={() => inspect(c.id)}>
                <span className="tm-name"><CompanyLogo name={c.name} src={c.small_logo_thumb_url} className="w-5 h-5" letterClass="text-xs" /><strong>{c.name}</strong></span>
                <span className="tm-source"><SourceBadge source={c.source || 'yc'} />{sourceNames[c.source || 'yc'] ?? c.source}</span>
                <span className="tm-sector">{c.industry || '—'}</span>
                <span className="tm-team">{c.team_size || '—'}</span>
                <span className="tm-funding">{funding(c)}</span>
                <span className={c.is_hiring ? 'tm-positive' : ''}>{c.is_hiring ? 'Yes' : c.is_hiring == null ? '—' : 'No'}</span>
              </button>
            </div>)}
        </div>
        <div className="tm-foot">
          <span>{total ? `${number(offset + 1)}–${number(offset + rows.length)} of ${number(total)}` : '0 results'}</span>
          <span className="tm-keys">↑ ↓ select · W watch · / search</span>
          {!watching && <div>
            <button disabled={!offset} aria-label="Previous page" onClick={() => { setOffset(Math.max(0, offset - PAGE)); select(undefined) }}><ChevronLeft size={17} /></button>
            <button disabled={!hasMore} aria-label="Next page" onClick={() => { setOffset(offset + PAGE); select(undefined) }}><ChevronRight size={17} /></button>
          </div>}
        </div>
      </section>

      <aside className="tm-side">
        <section className="tm-panel tm-details" ref={details} aria-label="Selected company">
          <h2>Company brief <span>{current && sourceLabel(current.source)}</span></h2>
          {current ? <div className="tm-brief">
            <div className="tm-title">
              <CompanyLogo name={current.name} src={current.small_logo_thumb_url} className="w-8 h-8"/>
              <h3>{current.name}</h3>
              <WatchButton company={current} watch={watch} large />
            </div>
            <p>{current.one_liner || current.industry || 'No description available.'}</p>
            <dl>{[
              ['Status', current.status], ['Batch', current.batch], ['Team', current.team_size || null],
              ['Funding', funding(current)], ['Location', current.country || current.all_locations], ['Record updated', date(current.updated_at)],
            ].map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value || (value === 0 ? 0 : '—')}</dd></div>)}</dl>
            {current.slug && <Link to={`/company/${encodeURIComponent(current.slug)}`}>Open company profile <ArrowUpRight size={14}/></Link>}
          </div> : <p className="tm-note">Select a company to inspect its data.</p>}
        </section>

        <section className="tm-panel" aria-label="Live dataset signals">
          <h2>Live signals <span>{liveChanges.data?.length ?? 0} recent</span></h2>
          {liveChanges.isPending ? (
            <p className="tm-note" role="status">Loading dataset feed…</p>
          ) : liveChanges.isError ? (
            <p className="tm-note tm-alert" role="alert">
              Could not load live signals. <button onClick={() => void liveChanges.refetch()}>Retry</button>
            </p>
          ) : !liveChanges.data?.length ? (
            <p className="tm-note">No recent dataset changes recorded yet.</p>
          ) : (
            <div className="tm-feed">
              {liveChanges.data.map(item => (
                <button
                  key={item.id}
                  type="button"
                  className="tm-feed-row"
                  onClick={() => {
                    if (item.companyId != null) inspect(item.companyId)
                  }}
                >
                  <span className="tm-feed-head">
                    <span className={`tm-tag tm-tag-${item.kind}`}>{item.tag}</span>
                    <strong>{item.name}</strong>
                    {item.at ? <span className="tm-feed-time">{signalAge(item.at)}</span> : null}
                  </span>
                  <span className="tm-feed-summary">{item.summary}</span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="tm-panel">
          <h2>Watchlist changes <span>{watch.items.length} / {WATCH_LIMIT}</span></h2>
          <div className="tm-note" aria-live="polite">
            {!watch.saved && <p className="tm-alert">Browser storage unavailable. Changes last only for this session.</p>}
            {failed.length > 0 && <p className="tm-alert">Showing saved data for {failed.join(', ')}. <button onClick={refresh}>Retry</button></p>}
            {!!watch.signals.length && <p>Since your last visit</p>}
            {watch.signals.map(({ company, text }) => <button key={company.id + text} className="tm-signal" onClick={() => { browse('Watchlist'); inspect(company.id) }}>
              <b>{company.name}</b> {text}
            </button>)}
            {!watch.items.length ? 'Star companies to monitor hiring, team size, funding and status in this browser.' :
              !watch.signals.length && (checking ? 'Checking watchlist…' : failed.length ? 'Some records could not be checked.' : 'No changes since your last visit or first save.')}
            {watch.full && <p>Remove a company to track another.</p>}
          </div>
          <div className="mt-3">
            <WatchlistAlertsPanel
              watchedIds={watch.items.map(c => c.id)}
              watchedNames={watch.items.map(c => c.name)}
            />
          </div>
        </section>

        <section className="tm-panel">
          <h2>YC sectors <span>Companies</span></h2>
          {sectors.length ? <div className="tm-bars">{sectors.map(([sector, count]) => <button key={sector}
            aria-pressed={industry === sector} onClick={() => { browse('Screener', 'yc', sector, topFunded); list.current?.parentElement?.scrollIntoView({ block: 'nearest' }) }}>
            <span>{sector}</span><i><em style={{ width: `${100 * count / sectors[0][1]}%` }} /></i><b>{number(count)}</b>
          </button>)}</div> : <p className="tm-note">{stats.isPending ? 'Loading sectors…' : 'Sector counts unavailable.'}</p>}
        </section>
      </aside>
    </div>
    <div className="tm-meta">
      <span>Checks every 5 min while visible. Source updates may lag. Dashes indicate missing data.</span>
      <span>{stats.isError || sources.isError ? 'Some totals are unavailable or stale.' : 'Watchlist saved in this browser only.'}</span>
    </div>
  </div>
}
