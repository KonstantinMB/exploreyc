import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Megaphone } from 'lucide-react'
import worldApi from '../../lib/worldApi'
import { cn } from '../../lib/utils'
import { WorldButton, WorldCard, WorldHeading } from './ui'

export interface PlotAnalyticsDailyPoint {
  day: string
  views: number
  clicks: number
  impressions: number
}

export interface PlotAnalyticsSummary {
  plot_id: number
  days: number
  views_period: number
  clicks_period: number
  impressions_period: number
  ctr_period: number
  daily: PlotAnalyticsDailyPoint[]
}

export interface PlotAnalyticsCardProps {
  plotId: string | number
  viewsTotal?: number
  clicksTotal?: number
  isPromoted?: boolean
  onUpgradeClick?: () => void
}

type RangeDays = 7 | 30

function formatShortDay(isoDay: string): string {
  const parsed = Date.parse(`${isoDay}T00:00:00Z`)
  if (!Number.isFinite(parsed)) return isoDay
  return new Date(parsed).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

export function PlotAnalyticsCard({
  plotId,
  viewsTotal = 0,
  clicksTotal = 0,
  isPromoted = false,
  onUpgradeClick,
}: PlotAnalyticsCardProps) {
  const [range, setRange] = useState<RangeDays>(7)

  const analyticsQuery = useQuery({
    queryKey: ['world', 'plot-analytics', plotId, range],
    queryFn: async () => {
      const res = await worldApi.getPlotAnalytics(plotId, range)
      return res.data
    },
    staleTime: 60_000,
    retry: 1,
  })

  const data = analyticsQuery.data
  const hasDailyActivity = Boolean(
    data &&
      (data.views_period > 0 ||
        data.clicks_period > 0 ||
        data.impressions_period > 0),
  )

  const usingFallbackTotals =
    (analyticsQuery.isError || (Boolean(data) && !hasDailyActivity)) &&
    (viewsTotal > 0 || clicksTotal > 0)

  const impressions = data ? data.impressions_period : 0
  const views = usingFallbackTotals ? viewsTotal : (data?.views_period ?? viewsTotal)
  const clicks = usingFallbackTotals ? clicksTotal : (data?.clicks_period ?? clicksTotal)
  const ctrLabel =
    views > 0
      ? `${(usingFallbackTotals || !data ? (clicks / views) * 100 : data.ctr_period).toFixed(1)}%`
      : '—'

  const daily = useMemo(() => data?.daily ?? [], [data])

  const maxDailyValue = useMemo(() => {
    let peak = 0
    for (const point of daily) {
      peak = Math.max(peak, point.impressions, point.views, point.clicks)
    }
    return Math.max(1, peak)
  }, [daily])

  const axisLabels = useMemo(() => {
    if (!daily.length) return null
    const first = formatShortDay(daily[0].day)
    const mid = formatShortDay(daily[Math.floor((daily.length - 1) / 2)].day)
    const last = formatShortDay(daily[daily.length - 1].day)
    return { first, mid, last }
  }, [daily])

  return (
    <WorldCard as="section" className="p-5" aria-label="Placement analytics">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <WorldHeading level={3} className="mb-1">
            Placement analytics
          </WorldHeading>
          <p className="text-sm text-muted-foreground">
            {usingFallbackTotals
              ? 'Showing all-time views and outbound clicks while daily history populates.'
              : `Globe impressions, listing views, and outbound website clicks over the last ${range} days.`}
          </p>
        </div>

        <div
          className="inline-flex rounded-sm border border-border bg-background/60 p-0.5"
          role="group"
          aria-label="Analytics time range"
        >
          {([7, 30] as const).map((days) => {
            const active = range === days
            return (
              <button
                key={days}
                type="button"
                aria-pressed={active}
                onClick={() => setRange(days)}
                className={cn(
                  'world-focus min-h-[2rem] rounded-sm px-2.5 py-1 font-mono text-xs font-semibold transition-colors duration-150',
                  active
                    ? 'bg-[#FB651E] text-black'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {days}d
              </button>
            )
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-sm border border-border bg-background/60 p-3">
          <p className="text-xs text-muted-foreground">Impressions</p>
          <p className="world-num mt-1 font-mono text-xl font-bold text-foreground">
            {analyticsQuery.isError && !data ? '—' : impressions.toLocaleString('en-US')}
          </p>
        </div>
        <div className="rounded-sm border border-border bg-background/60 p-3">
          <p className="text-xs text-muted-foreground">Profile views</p>
          <p className="world-num mt-1 font-mono text-xl font-bold text-foreground">
            {views.toLocaleString('en-US')}
          </p>
        </div>
        <div className="rounded-sm border border-border bg-background/60 p-3">
          <p className="text-xs text-muted-foreground">Outbound clicks</p>
          <p className="world-num mt-1 font-mono text-xl font-bold text-foreground">
            {clicks.toLocaleString('en-US')}
          </p>
        </div>
        <div className="rounded-sm border border-border bg-background/60 p-3">
          <p className="text-xs text-muted-foreground">CTR</p>
          <p className="world-num mt-1 font-mono text-xl font-bold text-[#FB651E]">
            {ctrLabel}
          </p>
        </div>
      </div>

      <div className="mt-4 rounded-sm border border-border bg-background/60 p-3">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="font-mono font-medium text-foreground">
            Daily activity ({range}d)
          </span>
          <div className="flex flex-wrap items-center gap-3 font-mono text-[11px]">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-[1px] bg-muted-foreground/35" aria-hidden />
              Impressions
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-[1px] bg-foreground/80" aria-hidden />
              Views
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-[1px] bg-[#FB651E]" aria-hidden />
              Clicks
            </span>
          </div>
        </div>

        {analyticsQuery.isPending ? (
          <div
            className="flex h-24 items-center justify-center font-mono text-xs text-muted-foreground"
            role="status"
          >
            Loading {range}-day metrics…
          </div>
        ) : daily.length > 0 ? (
          <div>
            <div
              className={cn(
                'flex h-24 items-end border-b border-border/80 pb-1',
                range === 30 ? 'gap-0.5' : 'gap-1.5',
              )}
              role="img"
              aria-label={`Daily metrics chart over ${range} days`}
            >
              {daily.map((point) => {
                const impHeight =
                  point.impressions > 0
                    ? Math.max(6, Math.round((point.impressions / maxDailyValue) * 100))
                    : 0
                const viewHeight =
                  point.views > 0
                    ? Math.max(6, Math.round((point.views / maxDailyValue) * 100))
                    : 0
                const clickHeight =
                  point.clicks > 0
                    ? Math.max(6, Math.round((point.clicks / maxDailyValue) * 100))
                    : 0
                const summary = `${formatShortDay(point.day)}: ${point.impressions} impressions, ${point.views} views, ${point.clicks} clicks`

                return (
                  <div
                    key={point.day}
                    title={summary}
                    aria-label={summary}
                    className="group relative flex h-full min-w-0 flex-1 items-end justify-center gap-[1px]"
                  >
                    <div
                      className="w-full max-w-[10px] rounded-t-[1px] bg-muted-foreground/30 transition-opacity group-hover:opacity-80"
                      style={{ height: impHeight > 0 ? `${impHeight}%` : '2px' }}
                    />
                    <div
                      className="w-full max-w-[10px] rounded-t-[1px] bg-foreground/80 transition-opacity group-hover:opacity-80"
                      style={{ height: viewHeight > 0 ? `${viewHeight}%` : '2px' }}
                    />
                    <div
                      className="w-full max-w-[10px] rounded-t-[1px] bg-[#FB651E] transition-opacity group-hover:opacity-90"
                      style={{ height: clickHeight > 0 ? `${clickHeight}%` : '2px' }}
                    />
                  </div>
                )
              })}
            </div>
            {axisLabels && (
              <div className="mt-1.5 flex items-center justify-between font-mono text-[11px] text-muted-foreground">
                <span>{axisLabels.first}</span>
                <span>{axisLabels.mid}</span>
                <span>{axisLabels.last}</span>
              </div>
            )}
          </div>
        ) : (
          <p className="py-4 text-center font-mono text-xs text-muted-foreground">
            {analyticsQuery.isError
              ? 'Daily breakdown is temporarily unavailable.'
              : 'No daily activity recorded in this window yet.'}
          </p>
        )}
      </div>

      {!isPromoted && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-[#FB651E]/30 bg-[#FB651E]/[0.06] px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-foreground">
              Want more impressions and outbound clicks?
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Promote this listing to pin an orange beacon on the globe and enter the Featured rail.
            </p>
          </div>
          {onUpgradeClick && (
            <WorldButton size="sm" onClick={onUpgradeClick}>
              <Megaphone className="h-3.5 w-3.5" aria-hidden />
              Promote listing
            </WorldButton>
          )}
        </div>
      )}
    </WorldCard>
  )
}

export default PlotAnalyticsCard
