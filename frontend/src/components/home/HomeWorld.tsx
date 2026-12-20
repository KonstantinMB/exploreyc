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

export function WorldListings() {
  const pins = useGlobe()
  const { remaining } = useFreePlots()
  const plots = pins.filter(pin => pin.kind === 'plot')
    .sort((a, b) => (b.total_cents ?? 0) - (a.total_cents ?? 0)).slice(0, 6)

  return (
    <section className="border-y py-6" aria-label="Startup placements on World">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Put your startup on the map</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Add your logo and link to a country on World. Paid placements start at {formatDollars(MIN_STAKE_CENTS)}.
            {remaining > 0 && <strong className="ml-1 text-foreground">
              {remaining} free founding {remaining === 1 ? 'plot' : 'plots'} left.
            </strong>}
          </p>
        </div>
        <Link to="/world" className="inline-flex min-h-11 items-center gap-2 rounded-md border px-4 font-semibold hover:border-primary">
          <MapPinPlus size={16} className="text-[var(--w-accent-ink)]" /> Add a startup
        </Link>
      </div>
      {plots.length > 0 && (
        <ul className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {plots.map(pin => (
            <li key={pin.id} className="min-w-0">
              <Link to={`/world/p/${pin.id}`} className="flex items-center gap-2 rounded border p-3 hover:border-primary">
                <CompanyLogo name={pin.name} src={pin.logo_url} className="h-6 w-6" />
                <span className="mr-auto truncate">{pin.name}</span>
                <WorldChip tone={pin.founding ? 'founding' : 'promoted'} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
