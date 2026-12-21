import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ArrowUpRight, MapPinPlus } from 'lucide-react'
import { geoDistance, geoGraticule, geoOrthographic, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import land from 'world-atlas/land-110m.json'
import worldApi, { type GlobePin } from '../../lib/worldApi'
import { MIN_STAKE_CENTS, formatDollars } from '../world/constants'
import { WorldChip } from '../world/ui'
import { useFreePlots } from '../world/useFreePlots'
import { CompanyLogo } from '../ui/CompanyLogo'
import { computeHubs } from '../world/globe/hubs'

// The homepage is a light, fixed projection of the World feed. Leave the 3D
// engine, fine-grained borders and orbit controls on the interactive route.
const center: [number, number] = [-44, 26]
const project = geoOrthographic().rotate([44, -26]).translate([320, 241]).scale(207)
const path = geoPath(project)
const topology = land as unknown as Parameters<typeof feature>[0]
const coast = path(feature(topology, topology.objects.land)) ?? ''
const grid = path(geoGraticule().step([15, 15])()) ?? ''
const cities = [
  { name: 'San Francisco', lng: -122.42, lat: 37.77, x: 16, y: 92 },
  { name: 'London', lng: -0.125, lat: 51.5, x: 505, y: 85 },
  { name: 'Lagos', lng: 3.38, lat: 6.52, x: 544, y: 330 },
  { name: 'São Paulo', lng: -46.63, lat: -23.55, x: 78, y: 397 },
]

function Atlas({ pins }: { pins: GlobePin[] }) {
  const hubs = useMemo(() => computeHubs(pins, 500).flatMap((hub) => {
    const point: [number, number] = [hub.longitude, hub.latitude]
    if (geoDistance(center, point) > Math.PI / 2) return []
    const xy = project(point)
    return xy ? [{ x: xy[0], y: xy[1], r: 1.8 + Math.log10(hub.count) * 1.25 }] : []
  }), [pins])

  return (
    <svg viewBox="0 0 640 480" aria-hidden="true" className="block w-full text-foreground">
      <defs>
        <pattern id="land-dots" patternUnits="userSpaceOnUse" width="4.3" height="4.3">
          <circle cx="2.15" cy="2.15" r="1.45" fill="currentColor" opacity=".8" />
        </pattern>
        <radialGradient id="ocean" cx=".35" cy=".35" r=".7">
          <stop stopColor="currentColor" stopOpacity="0" />
          <stop offset=".76" stopColor="currentColor" stopOpacity=".025" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".12" />
        </radialGradient>
      </defs>
      <g fill="none" stroke="currentColor" opacity=".24">
        <circle cx="320" cy="241" r="221" strokeDasharray="1 6" strokeWidth="5" />
        <path d="M75 241H565M320 7V475" strokeDasharray="3 5" />
        <path d="M10 19h18M19 10v18M612 19h18M621 10v18M10 461h18M19 452v18M612 461h18M621 452v18" />
      </g>
      <circle cx="320" cy="241" r="207" fill="url(#ocean)" stroke="currentColor" strokeOpacity=".4" />
      <path d={grid} stroke="currentColor" strokeOpacity=".16" fill="none" />
      <path d={coast} fill="url(#land-dots)" stroke="currentColor" strokeOpacity=".32" strokeWidth=".8" />
      <g fill="#ff6600">
        {hubs.map(({ x, y, r }) => <circle key={x + ',' + y} cx={x} cy={y} r={r} />)}
      </g>
      {cities.map(({ name, lng, lat, x, y }) => {
        const point = project([lng, lat])
        if (!point) return null
        const [cx, cy] = point
        const end = x < cx ? x + name.length * 10 : x
        return (
          <g key={name}>
            <path d={`M${cx} ${cy} L${end} ${y + 9} H${x < cx ? x : x + name.length * 10}`}
              fill="none" stroke="#ff6600" strokeWidth="1.5" />
            <circle cx={cx} cy={cy} r="12" fill="#ff6600" fillOpacity=".24" stroke="#ff6600" />
            <circle cx={cx} cy={cy} r="5" fill="#ff6600" stroke="hsl(var(--background))" strokeWidth="2" />
            <text x={x} y={y} fontSize="16" className="font-mono" fontWeight="600" fill="currentColor"
              stroke="hsl(var(--background))" strokeWidth="6" paintOrder="stroke">{name}</text>
          </g>
        )
      })}
    </svg>
  )
}

const empty: GlobePin[] = []
function useGlobe() {
  const { data } = useQuery({
    queryKey: ['world', 'globe'],
    queryFn: () => worldApi.getGlobe().then(r => r.data),
    staleTime: 60_000,
  })
  return data?.plots ?? empty
}

export function HomeWorld() {
  const pins = useGlobe()
  const seeds = useMemo(() => pins.filter(pin => pin.kind === 'seed'), [pins])
  return (
    <Link id="world" to="/world" className="group mx-auto block w-full max-w-[640px] scroll-mt-24">
      <Atlas pins={seeds} />
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
        <span className="inline-flex items-center gap-1 font-semibold group-hover:underline">
          Explore World <ArrowUpRight size={17} className="text-[var(--w-accent-ink)]" />
        </span>
        {seeds.length > 0 && <span className="border-l pl-3 font-mono text-xs text-muted-foreground">
          {seeds.length.toLocaleString()} mapped companies
        </span>}
      </div>
    </Link>
  )
}

// Paid plots sit on the globe as logo markers; with none yet, empty slots at real hubs
// show what a founder is buying: a visible spot on the map people browse.
function ShowcaseGlobe({ seeds, plots }: { seeds: GlobePin[]; plots: GlobePin[] }) {
  const hubs = useMemo(() => computeHubs(seeds, 400).flatMap((hub) => {
    const point: [number, number] = [hub.longitude, hub.latitude]
    if (geoDistance(center, point) > Math.PI / 2) return []
    const xy = project(point)
    return xy ? [{ ...hub, x: xy[0], y: xy[1], r: 1.6 + Math.log10(hub.count) * 1.35 }] : []
  }), [seeds])
  const markers = useMemo(() => plots.flatMap((pin) => {
    const point: [number, number] = [pin.lng, pin.lat]
    if (geoDistance(center, point) > Math.PI / 2) return []
    const xy = project(point)
    return xy ? [{ pin, x: xy[0], y: xy[1] }] : []
  }).slice(0, 12), [plots])
  // Empty slots at the busiest hubs, spaced so markers and labels never collide.
  const ghosts = useMemo(() => {
    if (markers.length) return []
    const picked: typeof hubs = []
    for (const hub of [...hubs].sort((a, b) => b.count - a.count)) {
      if (picked.every((p) => Math.hypot(p.x - hub.x, p.y - hub.y) > 150)) picked.push(hub)
      if (picked.length === 3) break
    }
    return picked
  }, [hubs, markers.length])

  return (
    <svg viewBox="0 0 640 480" role="img" aria-label="ExploreYC World globe with startup plots" className="block w-full text-foreground">
      <defs>
        <pattern id="show-dots" patternUnits="userSpaceOnUse" width="4.3" height="4.3">
          <circle cx="2.15" cy="2.15" r="1.45" fill="currentColor" opacity=".8" />
        </pattern>
        <radialGradient id="show-ocean" cx=".35" cy=".35" r=".7">
          <stop stopColor="#ff6600" stopOpacity="0" />
          <stop offset=".8" stopColor="#ff6600" stopOpacity=".04" />
          <stop offset="1" stopColor="#ff6600" stopOpacity=".14" />
        </radialGradient>
      </defs>
      <circle cx="320" cy="241" r="207" fill="url(#show-ocean)" stroke="currentColor" strokeOpacity=".35" />
      <path d={grid} stroke="currentColor" strokeOpacity=".14" fill="none" />
      <path d={coast} fill="url(#show-dots)" stroke="currentColor" strokeOpacity=".3" strokeWidth=".8" />
      <g fill="#ff6600" fillOpacity=".85">
        {hubs.map(({ x, y, r, name }) => <circle key={name + x} cx={x} cy={y} r={r} />)}
      </g>
      {markers.map(({ pin, x, y }, i) => (
        <g key={pin.id}>
          <clipPath id={`plot-clip-${i}`}><circle cx={x} cy={y} r="13" /></clipPath>
          <circle cx={x} cy={y} r="17" fill="hsl(var(--background))" stroke="#ff6600" strokeWidth="2.5" />
          {pin.logo_url
            ? <image href={pin.logo_url} x={x - 13} y={y - 13} width="26" height="26" clipPath={`url(#plot-clip-${i})`} preserveAspectRatio="xMidYMid slice" />
            : <text x={x} y={y + 5} textAnchor="middle" fontSize="14" fontWeight="700" fill="#ff6600">{pin.name.charAt(0)}</text>}
        </g>
      ))}
      {ghosts.map(({ x, y, name }, i) => (
        <g key={name + x}>
          <circle cx={x} cy={y} r="17" fill="hsl(var(--background))" fillOpacity=".9" stroke="#ff6600" strokeWidth="2" strokeDasharray="4 3" />
          <path d={`M${x - 6} ${y}H${x + 6}M${x} ${y - 6}V${y + 6}`} stroke="#ff6600" strokeWidth="2.2" strokeLinecap="round" />
          <text x={x} y={i % 2 ? y + 36 : y - 25} textAnchor="middle" fontSize="13" className="font-mono" fontWeight="600" fill="currentColor"
            stroke="hsl(var(--background))" strokeWidth="5" paintOrder="stroke">Your startup · {name.split(',')[0]}</text>
        </g>
      ))}
    </svg>
  )
}

export function WorldShowcase() {
  const pins = useGlobe()
  const { remaining } = useFreePlots()
  const seeds = useMemo(() => pins.filter(pin => pin.kind === 'seed'), [pins])
  const plots = useMemo(() => pins.filter(pin => pin.kind === 'plot')
    .sort((a, b) => (b.total_cents ?? 0) - (a.total_cents ?? 0)), [pins])
  const { data: audience } = useQuery({
    queryKey: ['world', 'audience'],
    queryFn: () => worldApi.getAudience().then((r) => r.data),
    staleTime: 60_000,
  })
  const stats = [
    { label: 'Startups on the map', value: seeds.length ? seeds.length.toLocaleString('en-US') : '—' },
    { label: 'Visitors (30 days)', value: audience?.visitors_30d != null ? audience.visitors_30d.toLocaleString('en-US') : '—' },
    { label: 'Countries reached', value: audience?.countries_count != null ? `${audience.countries_count}${audience.countries_capped ? '+' : ''}` : '—' },
    { label: 'Free founding plots', value: remaining > 0 ? `${remaining} left` : 'Taken' },
  ]

  return (
    <section id="world-showcase" aria-labelledby="world-showcase-title"
      className="my-6 grid items-center gap-8 overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-[#ff6600]/[0.06] via-background to-background p-6 sm:p-8 lg:grid-cols-[1.15fr_1fr] lg:gap-10 lg:p-10">
      <Link to="/world" className="order-2 block lg:order-1" aria-label="Open ExploreYC World">
        <ShowcaseGlobe seeds={seeds} plots={plots} />
      </Link>
      <div className="order-1 lg:order-2">
        <p className="font-mono text-xs font-semibold text-[var(--w-accent-ink)]">ExploreYC World</p>
        <h2 id="world-showcase-title" className="mt-2 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
          Get your startup seen on the map.
        </h2>
        <p className="mt-3 max-w-md text-base leading-relaxed text-muted-foreground">
          Founders, investors and AI builders browse the globe to discover startups. Pin your logo
          and link at your real location: free for the first founders, {formatDollars(MIN_STAKE_CENTS)} once after that.
        </p>
        <dl className="mt-6 grid grid-cols-2 gap-3">
          {stats.map(({ label, value }) => (
            <div key={label} className="rounded-lg border border-border bg-background/70 px-3 py-2.5">
              <dt className="font-mono text-[11px] text-muted-foreground">{label}</dt>
              <dd className="mt-0.5 text-xl font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/world#pick" className="inline-flex min-h-11 items-center gap-2 rounded-md bg-[#ff6600] px-5 text-sm font-semibold text-black hover:bg-orange-400">
            <MapPinPlus size={17} /> {remaining > 0 ? 'Claim a free founding plot' : `Claim a plot · ${formatDollars(MIN_STAKE_CENTS)}`}
          </Link>
          <Link to="/world" className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border px-5 text-sm font-semibold hover:bg-muted">
            Explore World <ArrowUpRight size={16} />
          </Link>
        </div>
        {plots.length > 0 && (
          <ul className="mt-6 grid gap-2 sm:grid-cols-2">
            {plots.slice(0, 4).map(pin => (
              <li key={pin.id} className="min-w-0">
                <Link to={`/world/p/${pin.id}`} className="flex items-center gap-2 rounded-md border border-border bg-background/70 p-2.5 hover:border-[#ff6600]">
                  <CompanyLogo name={pin.name} src={pin.logo_url} className="h-6 w-6" />
                  <span className="mr-auto truncate text-sm font-medium">{pin.name}</span>
                  <WorldChip tone={pin.founding ? 'founding' : 'promoted'} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
