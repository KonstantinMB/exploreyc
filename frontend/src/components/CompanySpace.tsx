import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import api from '../lib/api'
import { CompanyLogo } from './ui/CompanyLogo'
import { SourceBadge, sourceLabel } from './ui/SourceBadge'

interface SpaceCompany {
  id: number
  name: string
  slug: string
  one_liner?: string | null
  small_logo_thumb_url?: string | null
  website?: string | null
  source?: string | null
  batch?: string | null
  is_hiring?: boolean | null
  country?: string | null
}

interface CompanySpaceData {
  space: string | null
  total: number
  hiring: number
  funded: number
  funding_total_usd: number
  by_source: Record<string, number>
  top_countries: Record<string, number>
  yc_batches: { batch: string; companies: number }[]
  similar: SpaceCompany[]
}

const money = (usd: number) =>
  usd >= 1e9 ? `$${(usd / 1e9).toFixed(1)}B` : usd >= 1e6 ? `$${Math.round(usd / 1e6)}M` : usd > 0 ? `$${Math.round(usd / 1e3)}K` : '—'

/** "Who else is building this": peers across every source plus the shape of the market. */
export function CompanySpace({ companyId, companyName }: { companyId: number; companyName: string }) {
  const { data } = useQuery<CompanySpaceData>({
    queryKey: ['company-space', companyId],
    queryFn: async () => (await api.get<CompanySpaceData>(`/api/companies/${companyId}/space`)).data,
    staleTime: 1000 * 60 * 30,
  })
  if (!data || data.total === 0) return null

  const sources = Object.entries(data.by_source)
  const maxSource = Math.max(...sources.map(([, n]) => n), 1)
  const maxBatch = Math.max(...data.yc_batches.map((b) => b.companies), 1)
  const space = data.space?.split('->').pop()?.trim() || 'this space'
  const stats = [
    { label: 'Companies', value: data.total.toLocaleString('en-US') },
    { label: 'Hiring now', value: `${Math.round((data.hiring / data.total) * 100)}%` },
    { label: 'Funded', value: data.funded.toLocaleString('en-US') },
    { label: 'Capital raised', value: money(data.funding_total_usd) },
  ]

  return (
    <section className="rounded-xl border border-border bg-card p-6" aria-labelledby="company-space-title">
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="company-space-title" className="text-lg font-semibold tracking-tight text-foreground">
          Who else is building in {space}
        </h2>
        <Link
          to={`/database?search=${encodeURIComponent(space)}`}
          className="text-xs font-medium text-[var(--w-accent-ink)] hover:underline"
        >
          See all in Database →
        </Link>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-lg border border-border bg-background/60 px-3 py-2.5">
            <div className="font-mono text-[11px] text-muted-foreground">{s.label}</div>
            <div className="mt-0.5 text-xl font-semibold tabular-nums text-foreground">{s.value}</div>
          </div>
        ))}
      </div>

      <div className="mb-6 grid gap-6 md:grid-cols-2">
        <div>
          <h3 className="mb-2.5 text-sm font-semibold text-foreground">By source</h3>
          <ul className="space-y-2">
            {sources.map(([key, n]) => (
              <li key={key} className="flex items-center gap-2 text-xs">
                <SourceBadge source={key} />
                <span className="w-24 shrink-0 truncate text-muted-foreground">{sourceLabel(key)}</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                  <span className="block h-full rounded-full bg-[#FF6600]" style={{ width: `${(n / maxSource) * 100}%` }} />
                </span>
                <span className="w-10 shrink-0 text-right font-mono tabular-nums text-foreground">{n}</span>
              </li>
            ))}
          </ul>
        </div>
        {data.yc_batches.length > 1 && (
          <div>
            <h3 className="mb-2.5 text-sm font-semibold text-foreground">YC companies per batch</h3>
            <div className="flex h-28 items-end gap-1.5" role="img" aria-label="YC companies in this space per batch">
              {data.yc_batches.map((b) => (
                <div key={b.batch} className="flex flex-1 flex-col items-center gap-1" title={`${b.batch}: ${b.companies}`}>
                  <span className="font-mono text-[10px] tabular-nums text-muted-foreground">{b.companies}</span>
                  <span className="w-full rounded-t bg-[#FF6600]/80" style={{ height: `${Math.max(6, (b.companies / maxBatch) * 80)}px` }} />
                  <span className="truncate text-[9px] text-muted-foreground">{b.batch.replace(/^(\w{1,3})\w* (\d{2})(\d{2})$/, '$1 $3')}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {data.similar.length > 0 && (
        <>
          <h3 className="mb-3 text-sm font-semibold text-foreground">Closest to {companyName}</h3>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {data.similar.map((c) => (
              <Link
                key={c.id}
                to={`/company/${c.slug}`}
                className="group flex items-start gap-3 rounded-lg border border-border bg-background/60 p-3 transition-colors hover:border-[#FF6600]/50 hover:bg-muted/30"
              >
                <CompanyLogo src={c.small_logo_thumb_url} website={c.website} name={c.name} className="h-9 w-9" rounded="rounded-md" letterClass="text-sm" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-semibold text-foreground group-hover:text-[var(--w-accent-ink)]">{c.name}</span>
                    <SourceBadge source={c.source || 'yc'} />
                  </span>
                  {c.one_liner && <span className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{c.one_liner}</span>}
                  <span className="mt-1 flex flex-wrap gap-x-2 font-mono text-[10px] text-muted-foreground">
                    {c.batch && <span>{c.batch}</span>}
                    {c.country && <span>{c.country}</span>}
                    {c.is_hiring && <span className="text-emerald-600 dark:text-emerald-400">Hiring</span>}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
