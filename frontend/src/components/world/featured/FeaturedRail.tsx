import { useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { track } from '@vercel/analytics'
import { ExternalLink, Megaphone } from 'lucide-react'
import { cn } from '../../../lib/utils'
import worldApi, { type SponsorSlot } from '../../../lib/worldApi'
import { WorldCard, WorldChip, WorldHeading, WorldLogo, WorldRowButton } from '../ui'

const PROMOTIONS_POLL_MS = 60_000

/**
 * The mark for a paid placement.
 *
 * Was a local img/monogram pair. It is now the shared <WorldLogo>, so a
 * promoted plot, a leaderboard row, a seed pin's card and the plot page all
 * draw a company's artwork in one identical box — which is the whole point of
 * having a tile primitive, and the reason a rail of mixed logos and letters
 * keeps a straight left edge.
 */
function Mark({ name, logoUrl }: { name: string; logoUrl: string | null }) {
  return <WorldLogo src={logoUrl} name={name || '?'} size={32} />
}

function SponsorRow({ sponsor, scope }: { sponsor: SponsorSlot; scope: string }) {
  const ref = useRef<HTMLAnchorElement>(null)
  const viewedRef = useRef(false)

  useEffect(() => {
    const node = ref.current
    if (!node || typeof window === 'undefined' || !window.IntersectionObserver) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.intersectionRatio < 0.5 || viewedRef.current) return
        viewedRef.current = true
        observer.disconnect()
        track('sponsor_view', { placement: 'world_featured_rail', scope, label: sponsor.label })
        if (sponsor.id != null) {
          worldApi.trackPromotion(sponsor.id, 'view', scope).catch(() => {})
        }
      },
      { threshold: 0.5 }
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [sponsor.id, sponsor.label, scope])

  return (
    <a
      ref={ref}
      href={sponsor.url}
      target="_blank"
      rel="sponsored noopener noreferrer"
      onClick={() => {
        track('sponsor_click', { placement: 'world_featured_rail', scope, label: sponsor.label })
        if (sponsor.id != null) {
          worldApi.trackPromotion(sponsor.id, 'click', scope).catch(() => {})
        }
      }}
      className="group relative flex w-full items-center gap-3 border-b border-border/50 px-3 py-3 text-left transition-colors last:border-b-0 hover:bg-[#FB651E]/[0.04] focus-visible:bg-[#FB651E]/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#FB651E] sm:gap-4 sm:px-4"
    >
      <span
        aria-hidden="true"
        className="absolute bottom-0 left-0 top-0 w-[3px] origin-center scale-y-0 bg-[#FB651E] transition-transform duration-200 group-hover:scale-y-100 group-focus-visible:scale-y-100 motion-reduce:transition-none"
      />
      <span className="flex flex-none items-center gap-2">
        <Mark name={sponsor.label} logoUrl={sponsor.logo_url} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1 truncate text-sm font-semibold transition-colors group-hover:text-[#FB651E]">
          <span className="truncate">{sponsor.label}</span>
          <ExternalLink aria-hidden className="h-3 w-3 shrink-0 text-muted-foreground" />
        </span>
      </span>
      <span className="flex flex-none items-center gap-2">
        <WorldChip tone="sponsor" />
      </span>
    </a>
  )
}

export interface FeaturedRailProps {
  /** 'world' | 'country:XX' — passed through to /api/world/promotions. */
  scope?: string
  className?: string
}

/**
 * Featured rail: active promoted plots + sponsor slots for a scope.
 * Renders nothing at all when the scope has no active promotions — an empty
 * ad rail is dead weight on a globe overlay.
 *
 * Disclosure is structural, not a call-site convention: <WorldChip> supplies
 * its own "Promoted"/"Sponsor" copy, so there is no way to render one of these
 * rows without the label appearing on it.
 */
export function FeaturedRail({ scope = 'world', className }: FeaturedRailProps) {
  const { data } = useQuery({
    queryKey: ['world', 'promotions', scope],
    queryFn: () => worldApi.getPromotions(scope).then((r) => r.data),
    refetchInterval: PROMOTIONS_POLL_MS,
  })

  const featured = data?.featured ?? []
  const sponsors = data?.sponsors ?? []
  if (featured.length === 0 && sponsors.length === 0) return null

  return (
    <WorldCard
      as="section"
      aria-label="Featured and sponsored placements"
      className={cn('overflow-hidden', className)}
    >
      <div className="border-b border-border px-4 py-3">
        <WorldHeading level={3} action="Paid placement">
          <span className="inline-flex items-center gap-2">
            <Megaphone className="h-4 w-4 text-[#FB651E]" aria-hidden />
            Featured
          </span>
        </WorldHeading>
      </div>
      <ul className="flex flex-col">
        {featured.map((f) => (
          <li key={`featured-${f.plot_id}`}>
            <WorldRowButton
              to={`/world/p/${f.plot_id}`}
              leading={<Mark name={f.name} logoUrl={f.logo_url} />}
              title={f.name}
              trailing={<WorldChip tone="promoted" />}
            />
          </li>
        ))}
        {sponsors.map((s, i) => (
          <li key={`sponsor-${s.id ?? i}`}>
            {/*
              Deliberately not <WorldRowButton>. Its props are HTMLAttributes,
              which has no `rel`, and it hardcodes rel="noopener noreferrer" —
              so routing this through the primitive would silently drop
              rel="sponsored" from a paid link.
            */}
            <SponsorRow sponsor={s} scope={scope} />
          </li>
        ))}
      </ul>
    </WorldCard>
  )
}

export default FeaturedRail
