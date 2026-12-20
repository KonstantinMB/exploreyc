import { useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { track } from '@vercel/analytics'
import { ArrowUpRight } from 'lucide-react'
import worldApi from '../lib/worldApi'
import { resolveMediaUrl } from '../lib/api'
import { cn } from '../lib/utils'

export type SponsorPlacement = 'home' | 'database' | 'api' | 'company' | 'newsletter'

/** Only global sponsor inventory is syndicated. Never mix paid rows with search results. */
export default function SponsorSlot({
  placement,
  className,
}: {
  placement: SponsorPlacement
  className?: string
}) {
  const ref = useRef<HTMLAnchorElement>(null)
  const { data } = useQuery({
    queryKey: ['world', 'promotions', 'world'],
    queryFn: () => worldApi.getActivePromotions(),
    staleTime: 60_000,
    refetchInterval: 60_000,
  })
  const sponsor = data?.sponsors[0]
  const sponsorId = sponsor?.id
  const label = sponsor?.label

  useEffect(() => {
    const node = ref.current
    if (!node || !label || !window.IntersectionObserver) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.intersectionRatio < 0.5) return
        observer.disconnect()
        track('sponsor_view', { placement, label })
        if (sponsorId != null) {
          void worldApi.trackPromotion(sponsorId, 'view', placement)
        }
      },
      { threshold: 0.5 },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [label, placement, sponsorId])

  if (!sponsor) return null

  const logoSrc = sponsor.logo_url ? resolveMediaUrl(sponsor.logo_url) : ''

  return (
    <a
      ref={ref}
      href={sponsor.url}
      target="_blank"
      rel="sponsored noopener noreferrer"
      onClick={() => {
        track('sponsor_click', { placement, label: sponsor.label })
        if (sponsor.id != null) {
          void worldApi.trackPromotion(sponsor.id, 'click', placement)
        }
      }}
      className={cn(
        'my-4 flex min-w-0 items-center gap-3 rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm transition-colors hover:border-orange-500',
        className,
      )}
    >
      <span className="shrink-0 rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
        Sponsored
      </span>
      {logoSrc && (
        <img
          src={logoSrc}
          alt=""
          className="h-5 w-5 shrink-0 rounded object-cover"
          loading="lazy"
        />
      )}
      <span className="truncate font-semibold">{label}</span>
      <ArrowUpRight aria-hidden className="ml-auto h-4 w-4 shrink-0 text-muted-foreground" />
    </a>
  )
}
