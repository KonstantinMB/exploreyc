import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Loader2, Search, TrendingUp, Users, Building2 } from 'lucide-react';
import { apiClient, type HeroAnswer, type SimilarCompany } from '../lib/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/card';
import { IndustryBreakdownChart } from '../components/IndustryBreakdownChart';
import { BatchTimelineChart } from '../components/BatchTimelineChart';
import { SimilarCompaniesTable } from '../components/SimilarCompaniesTable';

const METER: Record<HeroAnswer['meter'], { label: string; text: string; ring: string; dot: string }> = {
  open: {
    label: 'OPEN FIELD',
    text: 'text-emerald-700 dark:text-emerald-400',
    ring: 'border-emerald-500/30 bg-emerald-500/10',
    dot: 'bg-emerald-500',
  },
  emerging: {
    label: 'EMERGING',
    text: 'text-[var(--w-accent-ink)]',
    ring: 'border-[#ff6600]/30 bg-[#ff6600]/10',
    dot: 'bg-[#ff6600]',
  },
  competitive: {
    label: 'COMPETITIVE',
    text: 'text-amber-700 dark:text-amber-400',
    ring: 'border-amber-500/30 bg-amber-500/10',
    dot: 'bg-amber-500',
  },
  crowded: {
    label: 'CROWDED',
    text: 'text-destructive',
    ring: 'border-destructive/30 bg-destructive/10',
    dot: 'bg-destructive',
  },
};

function Stat({ icon, value, label }: { icon: ReactNode; value: string; label: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3">
      <div className="text-[var(--w-accent-ink)]">{icon}</div>
      <div>
        <div className="font-mono tabular-nums text-lg font-semibold leading-none text-foreground">
          {value}
        </div>
        <div className="mt-1 font-sans text-xs text-muted-foreground">{label}</div>
      </div>
    </div>
  );
}

export function IdeaBreakdownPage() {
  const location = useLocation();
  const [params] = useSearchParams();
  const navState = location.state as { answer?: HeroAnswer; idea?: string } | null;
  const q = (params.get('q') || navState?.idea || '').trim();

  const [answer, setAnswer] = useState<HeroAnswer | null>(navState?.answer ?? null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Fetch only if we don't already have an enriched answer in hand. On a cache
    // hit this costs no embedding — it just re-serves the stored result.
    const hasEnriched = !!answer && Array.isArray(answer.all_matches);
    if (hasEnriched || q.length < 3) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    apiClient
      .heroAnswer(q)
      .then((res) => {
        if (!cancelled) setAnswer(res.data);
      })
      .catch((e: unknown) => {
        const err = e as { response?: { data?: { detail?: string } } };
        if (!cancelled) setError(err?.response?.data?.detail ?? 'Could not load this breakdown.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const matches: SimilarCompany[] = answer?.all_matches ?? [];
  const meter = answer ? METER[answer.meter] : null;

  return (
    <div className="bg-background font-sans">
      <div className="container mx-auto max-w-4xl px-4 py-10 md:py-12">
        <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-2 text-sm text-muted-foreground">
          <Link to="/" className="hover:text-foreground transition-colors">
            Home
          </Link>
          <span>/</span>
          <span className="text-foreground font-medium">Idea Breakdown</span>
        </nav>

        {q && (
          <h1 className="mb-6 text-2xl md:text-3xl font-semibold tracking-tight leading-snug text-foreground">
            &ldquo;{q}&rdquo;
          </h1>
        )}

        {loading && (
          <div className="flex items-center gap-3 py-16 text-sm text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin text-[var(--w-accent-ink)]" />
            Loading the full breakdown…
          </div>
        )}

        {!loading && error && (
          <div className="rounded-xl border border-border bg-card p-8 text-center">
            <p className="text-sm text-destructive">{error}</p>
            <Link
              to="/"
              className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-[#ff6600] px-4 py-2 text-xs font-semibold text-black hover:bg-[#ff8030] transition-colors"
            >
              <Search className="h-3.5 w-3.5" /> Try a new search
            </Link>
          </div>
        )}

        {!loading && !error && !answer && (
          <div className="rounded-xl border border-border bg-card p-8 text-center">
            <p className="text-sm text-muted-foreground">
              Nothing to show yet — start from a search on the home page.
            </p>
            <Link
              to="/"
              className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-[#ff6600] px-4 py-2 text-xs font-semibold text-black hover:bg-[#ff8030] transition-colors"
            >
              <Search className="h-3.5 w-3.5" /> Go to search
            </Link>
          </div>
        )}

        {!loading && answer && meter && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="space-y-8"
          >
            {/* Verdict */}
            <div className="rounded-xl border border-border bg-card p-6">
              <div className="flex flex-wrap items-center gap-3">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-[11px] font-semibold tracking-wider ${meter.text} ${meter.ring}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${meter.dot}`} />
                  {meter.label}
                </span>
                <span className="text-base font-semibold tracking-tight text-foreground">
                  {answer.headline}
                </span>
                {answer.cached && (
                  <span className="ml-auto inline-flex items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-0.5 text-xs text-muted-foreground">
                    <TrendingUp className="h-3 w-3" /> Instant
                  </span>
                )}
              </div>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                {answer.prose || answer.summary}
              </p>
            </div>

            {/* Market stats */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat
                icon={<Building2 className="h-4 w-4" />}
                value={String(answer.total_similar)}
                label="similar companies"
              />
              <Stat
                icon={<TrendingUp className="h-4 w-4" />}
                value={`${answer.market_size_percentage}%`}
                label="of YC portfolio"
              />
              <Stat
                icon={<TrendingUp className="h-4 w-4" />}
                value={`${Math.round(answer.recent_share * 100)}%`}
                label="from recent batches"
              />
              <Stat
                icon={<Users className="h-4 w-4" />}
                value={`${Math.round(answer.hiring_share * 100)}%`}
                label="actively hiring"
              />
            </div>

            {/* Charts */}
            {answer.total_similar > 0 && (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {answer.industry_breakdown && Object.keys(answer.industry_breakdown).length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base font-semibold tracking-tight">
                        Industry Breakdown
                      </CardTitle>
                      <CardDescription>Similar companies by industry</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <IndustryBreakdownChart data={answer.industry_breakdown} />
                    </CardContent>
                  </Card>
                )}
                {answer.batch_timeline && answer.batch_timeline.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base font-semibold tracking-tight">
                        Batch Timeline
                      </CardTitle>
                      <CardDescription>When similar companies were founded</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <BatchTimelineChart data={answer.batch_timeline} />
                    </CardContent>
                  </Card>
                )}
              </div>
            )}

            {/* Company table */}
            {matches.length > 0 ? (
              <SimilarCompaniesTable companies={matches} />
            ) : (
              answer.total_similar > 0 && (
                <div className="rounded-xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
                  Company details are refreshing — reload in a moment to see the full list.
                </div>
              )
            )}
          </motion.div>
        )}
      </div>
    </div>
  );
}
