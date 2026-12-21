import { Suspense, useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, ArrowUpRight, LocateFixed, Search } from 'lucide-react'
import { useApp } from '../../contexts/AppContext'
import worldApi, { type GlobePin } from '../../lib/worldApi'
import { SourceBadge, sourceLabel } from '../../components/ui/SourceBadge'
import { DotPattern } from '../../components/ui/dot-pattern'
import { WorldButton, WorldLogo } from '../../components/world/ui'
import { worldButtonClass } from '../../components/world/styles'
import SeedCompanyDialog from '../../components/world/SeedCompanyDialog'
import WorldBoards from '../../components/world/boards/WorldBoards'
import FeaturedRail from '../../components/world/featured/FeaturedRail'
import PaidShowcase from '../../components/world/featured/PaidShowcase'
import { PulseTicker } from '../../components/world/pulse/PulseTicker'
import { WorldFilterPanel, useWorldLayers } from '../../components/world/filters'
import { parseCompanyIds, selectCompanies } from '../../components/world/filters/selection'
import GlobeControls from '../../components/world/globe/GlobeControls'
import CountryPanel from '../../components/world/country/CountryPanel'
import CountryPicker from '../../components/world/country/CountryPicker'
import ActivityPanel from '../../components/world/activity/ActivityPanel'
import { AudienceReach } from '../../components/world/audience/WorldAudience'
import StakeModal from '../../components/world/stake/StakeModal'
import { useFreePlots } from '../../components/world/useFreePlots'
import { useHubTour } from '../../components/world/globe/tour'
import { formatDollars, MIN_STAKE_CENTS } from '../../components/world/constants'
import { LazyWorldGlobe, type GlobeFocus } from './worldLazy'

const NO_PINS: GlobePin[] = []
const minimum = formatDollars(MIN_STAKE_CENTS)

interface StakeTarget {
  iso: string
  name: string
  centsToBeat: number | null
}

export default function WorldPage() {
  const { search } = useLocation()
  const rawIds = new URLSearchParams(search).get('ids')
  // Navigating between shared sets resets local search and camera, never stored preferences.
  return <WorldView key={rawIds === null ? 'all' : 'set:' + rawIds} rawIds={rawIds} />
}

function WorldView({ rawIds }: {rawIds: string | null}) {
  const { darkMode } = useApp()
  const navigate = useNavigate()
  const [seedPin, setSeedPin] = useState<GlobePin | null>(null)
  const [selectedIso, setSelectedIso] = useState<string | null>(null)
  const [stake, setStake] = useState<StakeTarget | null>(null)
  const [focus, setFocus] = useState<GlobeFocus>(null)
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(40)
  const term = useDeferredValue(query.trim().toLowerCase())
  const { remaining } = useFreePlots()
  const globe = useQuery({
    queryKey: ['world', 'globe'],
    queryFn: () => worldApi.getGlobe().then((r) => r.data),
    refetchInterval: 60_000,
  })
  const pins = globe.data?.plots ?? NO_PINS
  const ids = useMemo(() => parseCompanyIds(rawIds), [rawIds])
  const scope = useMemo(() => selectCompanies(pins, ids), [pins, ids])
  const layers = useWorldLayers(scope, ids !== null)
  const visible = useMemo(() => !term ? layers.visiblePins : layers.visiblePins.filter(pin =>
    pin.kind === 'plot' || [pin.name, pin.location, pin.industry, pin.batch, pin.source ? sourceLabel(pin.source) : null].some(
      value => value?.toLowerCase().includes(term),
    )), [term, layers.visiblePins])
  const companies = useMemo(() => visible.filter(pin => pin.kind === 'seed'), [visible])
  const tour = useHubTour(companies, { onJump: setFocus })
  const initialFocus = useMemo(() => {
    const first = companies[0]
    return (ids || term) && first ? { lat: first.lat, lng: first.lng, distance: 1.65 } : null
  }, [companies, ids, term])
  const selectCountry = useCallback((iso: string) => {
    const code = iso.trim().toUpperCase()
    if (!/^[A-Z]{2}$/.test(code)) return
    tour.stop()
    setSelectedIso(code)
    setFocus({ iso: code })
    document.getElementById('atlas')?.scrollIntoView({ block: 'nearest' })
  }, [tour])
  useEffect(() => {
    if (!selectedIso || stake || seedPin) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) setSelectedIso(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedIso, stake, seedPin])

  const reset = () => {
    setQuery('')
    setFocus(null)
    if (!layers.companiesOn) layers.setCompaniesOn(true)
    layers.clearFilters()
  }
  const hasPlots = pins.some(pin => pin.kind === 'plot')
  const hasPaid = pins.some(pin => pin.kind === 'plot' && !pin.founding)
  const mapCount = companies.length.toLocaleString('en-US')

  return (
    <div className="world-root relative min-h-screen">
      <Helmet>
        <title>ExploreYC World — Interactive 3D Map of Global Startups</title>
        <meta name="description" content="Explore startup hubs across Y Combinator, Antler, Speedrun, Product Hunt & Hacker News, filter companies by source and industry, or feature your startup on the globe." />
        <meta property="og:image" content={window.location.origin + '/og-world.png'} />
      </Helmet>

      <div className="container mx-auto px-4">
        <header className="flex flex-wrap items-center justify-between gap-3 py-5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">ExploreYC World</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {ids ? 'Shared company map' : 'Explore startup hubs and find companies hiring around the world.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {remaining > 0 ? (
              <span className="text-xs font-medium text-[color:var(--w-accent-ink)]">
                {remaining} free founding {remaining === 1 ? 'plot' : 'plots'} left
              </span>
            ) : null}
            <a href="#pick" className={worldButtonClass('primary', 'md')}>
              Add your startup <ArrowRight className="h-4 w-4" aria-hidden />
            </a>
          </div>
        </header>

        <div className="grid overflow-hidden rounded-lg border border-border bg-card lg:grid-cols-[minmax(0,1fr)_21rem]">
          <section id="atlas" aria-label="Startup globe" className="relative isolate h-[clamp(23rem,59svh,42rem)] scroll-mt-20 overflow-hidden bg-background lg:h-[clamp(32rem,72svh,70rem)]">
            <DotPattern color="hsl(var(--primary) / 0.12)" size={24} radius={0.5} />
            <Suspense fallback={<p role="status" className="absolute inset-0 grid place-items-center text-sm">Loading the globe…</p>}>
              <LazyWorldGlobe
                plots={visible}
                darkMode={darkMode}
                focus={focus ?? initialFocus}
                initialDistance={3.35}
                onInteract={tour.stop}
                onSelectPlot={(id) => navigate('/world/p/' + id)}
                onSelectSeed={pin => { tour.stop(); setSeedPin(pin) }}
                onSelectCountry={selectCountry}
                selectedIso={selectedIso}
                className="absolute inset-0"
              />
            </Suspense>
            {selectedIso ? (
              <div className="absolute inset-x-3 bottom-3 z-20 h-[calc(100%-1.5rem)] max-h-[28rem] sm:left-auto sm:right-4 sm:w-[21rem]">
                <CountryPanel iso={selectedIso} onClose={() => setSelectedIso(null)} onClaim={setStake} className="h-full" />
              </div>
            ) : (
              <>
                <GlobeControls className="absolute right-2 top-2 z-10 sm:right-4 sm:top-4" onFocus={setFocus} tour={tour} />
                <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                  <span className="rounded border border-border bg-card/95 px-2 py-1.5 font-mono">
                    {globe.isPending ? 'Loading companies…' : !globe.data ? 'Map data unavailable' : !layers.companiesOn ? 'Directory hidden' : mapCount + ' companies'}
                  </span>
                  {layers.paidCount > 0 && <span className="rounded bg-card/95 px-2 py-1.5">{layers.paidCount} paid</span>}
                  {layers.foundingCount > 0 && <span className="rounded bg-card/95 px-2 py-1.5">{layers.foundingCount} founding</span>}
                </div>
              </>
            )}
          </section>

          <section aria-label="Company directory" className="flex h-[25rem] min-w-0 flex-col border-t border-border lg:h-[clamp(32rem,72svh,70rem)] lg:border-l lg:border-t-0">
            <div className="space-y-3 border-b border-border p-3.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold">{ids ? 'Your selection' : 'Company directory'}</h2>
                {ids ? <Link className="world-link text-xs" to="/world">Full map</Link> : <WorldFilterPanel layers={layers} />}
              </div>
              {ids && globe.data ? (
                <p className="text-xs text-muted-foreground">
                  {scope.length} of {ids.size} mapped.
                  {scope.length < ids.size && ' Locations unavailable here include companies with claimed plots.'}
                  {!ids.size && ' This link contains no valid company IDs.'}
                </p>
              ) : null}
              <label className="flex items-center gap-2 rounded-md border border-border bg-background px-3 focus-within:ring-2 focus-within:ring-primary">
                <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                <input type="search" aria-label="Search mapped companies" placeholder="Company, city or industry" value={query}
                  className="h-10 w-full min-w-0 bg-transparent text-base outline-none sm:text-sm"
                  onChange={event => {
                    tour.stop()
                    setSelectedIso(null)
                    setLimit(40)
                    setFocus(null)
                    if (!layers.companiesOn) layers.setCompaniesOn(true)
                    setQuery(event.target.value)
                  }} />
              </label>
              <p className="flex items-center justify-between text-xs text-muted-foreground" role="status">
                <span>{!globe.data ? 'Directory' : mapCount + ' matches'} · {companies.filter(p => p.is_hiring).length.toLocaleString('en-US')} hiring</span>
                {term || layers.activeFilterCount ? <button className="world-link" onClick={reset}>Reset</button> : null}
              </p>
            </div>
            <div className="world-scroll-list min-h-0 flex-1 overflow-y-auto">
              {globe.isPending ? <p className="p-4 text-sm">Loading companies…</p> : !globe.data ? (
                <div role="alert" className="p-4 text-sm">Could not load the directory. <button className="world-link" onClick={() => void globe.refetch()}>Retry</button></div>
              ) : !companies.length ? (
                <div className="space-y-3 p-4 text-sm">
                  <p>{!layers.companiesOn ? 'The directory layer is hidden.' : 'No mapped companies match this selection.'}</p>
                  {ids && !scope.length ? <Link className="world-link" to="/database">Browse the database</Link> :
                    <WorldButton size="sm" variant="secondary" onClick={reset}>Show companies</WorldButton>}
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {companies.slice(0, limit).map(pin => (
                    <li key={pin.id} className="flex items-center gap-1 px-2 hover:bg-muted/50">
                      <button className="world-focus flex min-w-0 flex-1 items-center gap-2.5 px-1.5 py-3 text-left" onClick={() => { tour.stop(); setSeedPin(pin) }}>
                        <WorldLogo size={30} name={pin.name} src={pin.logo_url} />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5 truncate text-sm font-semibold">
                            <span className="truncate">{pin.name}</span>
                            {pin.source && <SourceBadge source={pin.source} className="shrink-0" />}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">{[pin.location, pin.batch || (pin.source ? sourceLabel(pin.source) : null)].filter(Boolean).join(' · ')}</span>
                        </span>
                        {pin.is_hiring && <span className="text-[11px] text-[color:var(--w-accent-ink)]">Hiring</span>}
                      </button>
                      <button className="world-focus grid h-10 w-10 place-items-center rounded text-muted-foreground hover:bg-background hover:text-foreground"
                        aria-label={'Locate ' + pin.name + ' on globe'} title="Locate on globe" onClick={() => {
                          tour.stop()
                          setSelectedIso(null)
                          setFocus({lat: pin.lat, lng: pin.lng, distance: 1.35})
                          document.getElementById('atlas')?.scrollIntoView({block: 'nearest'})
                        }}><LocateFixed aria-hidden className="h-4 w-4" /></button>
                    </li>
                  ))}
                </ul>
              )}
              {companies.length > limit && <button className="world-link w-full py-3 text-sm" onClick={() => setLimit(n => n + 40)}>Show more companies</button>}
            </div>
            <Link to="/database" className="world-link flex items-center justify-between border-t border-border px-4 py-3 text-sm">Browse the full database <ArrowUpRight aria-hidden className="h-4 w-4" /></Link>
          </section>
        </div>

        <PulseTicker className="mt-3" />

        <section id="pick" tabIndex={-1} aria-label="Add your startup" className="grid scroll-mt-24 items-start gap-6 py-10 focus:outline-none md:grid-cols-2 md:gap-10">
          <div className="max-w-lg">
            <h2 className="text-2xl font-bold tracking-tight">Put your startup on the map</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Choose a country and enter your website or social profile. We assign a location in that country.
              Add your logo and description, then share your listing.
            </p>
            {remaining > 0 && <p className="mt-4 text-sm font-semibold text-[color:var(--w-accent-ink)]">{remaining} free founding {remaining === 1 ? 'plot' : 'plots'} available · One per account · No card needed</p>}
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Paid listings start at <strong className="text-foreground">{minimum} once</strong>. Country rankings change with total spend.
              Paid placement does not change directory results or guarantee views.
            </p>
            <AudienceReach className="mt-4" />
          </div>
          <CountryPicker onSelect={selectCountry} className="max-h-[20rem]" />
        </section>

        {hasPlots && <PaidShowcase pins={pins} className="border-t border-border py-8" />}
        <FeaturedRail />
        {hasPlots && (
          <section id="board" aria-label="World leaderboards" className="scroll-mt-24 border-t border-border py-10">
            <h2 className="text-xl font-semibold">Startup visibility rankings</h2>
            <p className="mb-5 mt-1 text-sm text-muted-foreground">Compare advertising spend and the number of listings in each country.</p>
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
              <WorldBoards feature onClaim={() => document.getElementById('pick')?.focus()} />
              {hasPaid && <ActivityPanel rows={8} label="Recent promotions" onSelectCountry={selectCountry} />}
            </div>
          </section>
        )}
      </div>
      <SeedCompanyDialog pin={seedPin} onClaimCountry={iso => { setSeedPin(null); selectCountry(iso) }} onClose={() => setSeedPin(null)} />
      {stake && <StakeModal iso={stake.iso} countryName={stake.name} centsToBeat={stake.centsToBeat} onClose={() => setStake(null)} />}
    </div>
  )
}
