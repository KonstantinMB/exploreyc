import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowRight, Database, ExternalLink, CheckCircle2 } from 'lucide-react';
import { apiClient, type Company } from '../lib/api';
import { CompanyLogo } from './ui/CompanyLogo';
import { SourceBadge } from './ui/SourceBadge';

const PREVIEW_LIMIT = 8;

// A lean, non-interactive teaser of the /database table — latest startups
// across sources. No filters or pagination; the CTA drives users to the full page.
export function DatabasePreview() {
  const { data, isLoading } = useQuery({
    queryKey: ['database-preview'],
    queryFn: () =>
      apiClient.getCompanies({ limit: PREVIEW_LIMIT, source: 'all', merged: true, has_logo: true }).then((r) => r.data),
    staleTime: 1000 * 60 * 5,
  });

  const companies: Company[] = data?.companies ?? [];
  const total = data?.total ?? 0;

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden font-sans">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-border bg-muted/20">
        <div className="flex items-center gap-2 text-sm">
          <Database className="w-4 h-4 text-[var(--w-accent-ink)]" />
          <span className="font-semibold tracking-tight">Latest startups across sources</span>
          {total > 0 && (
            <span className="font-mono tabular-nums text-muted-foreground text-xs">
              {total.toLocaleString()} total
            </span>
          )}
        </div>
        <Link
          to="/database"
          className="group inline-flex items-center gap-1.5 text-xs font-medium text-[var(--w-accent-ink)] hover:underline"
        >
          Open full database
          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
        </Link>
      </div>

      {/* Table */}
      <div className="overflow-x-auto" style={{ WebkitOverflowScrolling: 'touch' }}>
        <table className="w-full text-sm border-collapse" style={{ minWidth: 'max-content' }}>
          <thead>
            <tr className="border-b border-border bg-muted/30 text-xs text-muted-foreground">
              <th className="px-3 py-2.5 text-left font-medium">Company</th>
              <th className="px-3 py-2.5 text-left font-medium">Source</th>
              <th className="px-3 py-2.5 text-left font-medium">Cohort</th>
              <th className="px-3 py-2.5 text-left font-medium hidden sm:table-cell">Industry</th>
              <th className="px-3 py-2.5 text-left font-medium hidden md:table-cell">Location</th>
              <th className="px-3 py-2.5 text-right font-medium hidden md:table-cell">Team</th>
              <th className="px-3 py-2.5 text-center font-medium">Hiring</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && companies.length === 0
              ? Array.from({ length: PREVIEW_LIMIT }).map((_, i) => (
                  <tr key={i} className="border-b border-border/50">
                    <td className="px-3 py-2.5" colSpan={7}>
                      <div className="h-4 bg-muted/40 rounded animate-pulse" />
                    </td>
                  </tr>
                ))
              : companies.map((c, i) => (
                  <tr
                    key={c.id}
                    className={`border-b border-border/50 hover:bg-muted/20 transition-colors ${
                      i % 2 === 0 ? '' : 'bg-muted/5'
                    }`}
                  >
                    <td className="px-3 py-2.5">
                      <Link to={`/company/${c.slug}`} className="flex items-center gap-2.5 min-w-0 group">
                        <CompanyLogo
                          src={c.small_logo_thumb_url}
                          name={c.name}
                          className="w-5 h-5"
                          rounded="rounded-md"
                          letterClass="text-[8px]"
                        />
                        <span className="font-medium truncate group-hover:text-[var(--w-accent-ink)] transition-colors max-w-[160px]">
                          {c.name}
                        </span>
                      </Link>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <SourceBadge source={c.source} />
                    </td>
                    <td className="px-3 py-2.5 text-xs text-muted-foreground whitespace-nowrap">{c.batch || '—'}</td>
                    <td className="px-3 py-2.5 text-xs text-muted-foreground hidden sm:table-cell">
                      <span className="truncate block max-w-[130px]">{c.industry || '—'}</span>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-muted-foreground hidden md:table-cell">
                      <span className="truncate block max-w-[120px]">
                        {c.all_locations ? c.all_locations.split(';')[0].trim() : '—'}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-right font-mono tabular-nums hidden md:table-cell">
                      {c.team_size ? c.team_size.toLocaleString() : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      {c.is_hiring ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mx-auto" />
                      ) : (
                        <span className="text-muted-foreground/40">—</span>
                      )}
                    </td>
                  </tr>
                ))}
          </tbody>
        </table>
      </div>

      {/* Footer CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-border bg-muted/10">
        <span className="text-xs text-muted-foreground">
          {total > 0 ? <><span className="font-mono tabular-nums">{total.toLocaleString()}</span> companies · </> : ''}sortable · filterable
        </span>
        <Link
          to="/database"
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#ff6600] hover:bg-[#ff8030] text-black text-xs font-semibold transition-colors rounded-md"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          Explore the database
        </Link>
      </div>
    </div>
  );
}
