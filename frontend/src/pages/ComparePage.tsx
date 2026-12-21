import { useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Check,
  Copy,
  Download,
  Earth,
  ExternalLink,
  FileText,
  Loader2,
  Plus,
  Search,
  Star,
  X,
} from 'lucide-react';
import { apiClient, type Company } from '../lib/api';
import { useWatchlist } from '../lib/terminalWatchlist';
import { CompanyLogo } from '../components/ui/CompanyLogo';
import { MergedSourceBadges, SourceBadge, sourceLabel } from '../components/ui/SourceBadge';

const MAX_BATCH = 25;
const MAX_DISPLAY = 6;

type CompanyWithJobs = Company & {
  open_jobs?: number | null;
  jobs_count?: number | null;
  open_positions?: number | null;
};

const compactUsd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
});

function formatUsd(amount?: number | null): string | null {
  if (amount == null || !Number.isFinite(amount) || amount <= 0) return null;
  return compactUsd.format(amount);
}

function parseIdsParam(raw: string | null): number[] {
  if (!raw) return [];
  const seen = new Set<number>();
  const out: number[] = [];
  for (const part of raw.split(',')) {
    const trimmed = part.trim();
    if (!/^\d{1,15}$/.test(trimmed)) continue;
    const id = Number(trimmed);
    if (!Number.isSafeInteger(id) || id <= 0 || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
    if (out.length >= MAX_BATCH) break;
  }
  return out;
}

function parseListField(value?: string | string[] | null): string[] {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value.map((v) => String(v).trim()).filter(Boolean);
  }
  const raw = value.trim();
  if (!raw) return [];
  if (raw.startsWith('[')) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((v) => String(v).trim()).filter(Boolean);
      }
    } catch {
      // fall through to comma/semicolon splitting
    }
  }
  return raw
    .split(/[,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function safeWebsiteUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return null;
  const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const u = new URL(normalized);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    return u.toString();
  } catch {
    return null;
  }
}

function displayHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, '');
  } catch {
    return url;
  }
}

function formatLocationSummary(c: Company): string {
  const loc = (c.all_locations || '')
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 2)
    .join(', ');
  const country = (c.country || '').trim();
  if (loc && country) {
    return loc.toLowerCase().includes(country.toLowerCase()) ? loc : `${loc} · ${country}`;
  }
  return loc || country || '—';
}

function getOpenJobsCount(c: CompanyWithJobs): number | null {
  const candidate = c.open_jobs ?? c.jobs_count ?? c.open_positions;
  return typeof candidate === 'number' && Number.isFinite(candidate) && candidate >= 0
    ? candidate
    : null;
}

function formatHiringText(c: CompanyWithJobs): string {
  const jobs = getOpenJobsCount(c);
  if (c.is_hiring) {
    return jobs != null && jobs > 0 ? `Hiring (${jobs} open)` : 'Hiring';
  }
  if (c.is_hiring === false) {
    return jobs != null && jobs > 0 ? `Not marked hiring (${jobs} open)` : 'Not hiring';
  }
  return jobs != null ? `${jobs} open` : '—';
}

function formatFundingSummary(c: Company): string {
  const parts: string[] = [];
  const total = formatUsd(c.funding_total_usd);
  if (total) parts.push(`Total: ${total}`);
  const lastUsd = formatUsd(c.funding_last_round_usd);
  if (c.funding_last_round_name || lastUsd) {
    const round = [c.funding_last_round_name, lastUsd].filter(Boolean).join(' · ');
    parts.push(`Last round: ${round}`);
  }
  const val = formatUsd(c.valuation_usd);
  if (val) parts.push(`Valuation: ${val}`);
  return parts.length ? parts.join(' | ') : '—';
}

function formatTeamSize(c: Company): string {
  const parts: string[] = [];
  if (c.team_size != null && c.team_size > 0) parts.push(c.team_size.toLocaleString('en-US'));
  if (c.employee_count != null && c.employee_count > 0 && c.employee_count !== c.team_size) {
    parts.push(`${c.employee_count.toLocaleString('en-US')} est.`);
  }
  return parts.length ? parts.join(' · ') : '—';
}

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function escapeMarkdownCell(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\r?\n+/g, ' ').trim() || '—';
}

function downloadBlob(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function ComparePage() {
  const [params, setParams] = useSearchParams();
  const requestedIds = useMemo(() => parseIdsParam(params.get('ids')), [params]);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const { has: isWatched, toggle: toggleWatch, full: watchlistFull } = useWatchlist();

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(searchInput.trim()), 220);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const {
    data: batchCompanies,
    isLoading: batchLoading,
    isError: batchError,
    refetch: refetchBatch,
  } = useQuery({
    queryKey: ['compare-batch', requestedIds],
    queryFn: () => apiClient.getCompaniesBatch(requestedIds).then((r) => r.data.companies),
    enabled: requestedIds.length > 0,
    staleTime: 300_000,
  });

  const companies = useMemo<CompanyWithJobs[]>(
    () => (batchCompanies ?? []).slice(0, MAX_DISPLAY),
    [batchCompanies],
  );

  const displayedIds = useMemo(() => companies.map((c) => c.id), [companies]);
  const selectedIdSet = useMemo(() => new Set(requestedIds), [requestedIds]);

  const showPicker = companies.length < 2 || pickerOpen;

  const { data: searchResults, isFetching: searching } = useQuery({
    queryKey: ['compare-picker', debouncedSearch],
    queryFn: () =>
      apiClient
        .getCompanies({
          source: 'all',
          limit: 8,
          ...(debouncedSearch ? { search: debouncedSearch } : { has_logo: true }),
        })
        .then((r) => r.data.companies),
    enabled: showPicker,
    staleTime: 60_000,
  });

  function updateIds(nextIds: number[]) {
    const next = new URLSearchParams(params);
    if (nextIds.length > 0) {
      next.set('ids', nextIds.slice(0, MAX_BATCH).join(','));
    } else {
      next.delete('ids');
    }
    setParams(next, { replace: true });
  }

  function addCompany(id: number) {
    if (selectedIdSet.has(id) || companies.length >= MAX_DISPLAY) return;
    const base = companies.length > 0 ? companies.map((c) => c.id) : requestedIds;
    const nextIds = [...base.filter((x) => x !== id), id];
    updateIds(nextIds);
    setSearchInput('');
    if (nextIds.length >= MAX_DISPLAY) {
      setPickerOpen(false);
    }
  }

  function removeCompany(id: number) {
    const nextIds = requestedIds.filter((x) => x !== id);
    updateIds(nextIds);
  }

  async function handleCopyLink() {
    if (displayedIds.length === 0) return;
    const url = `${window.location.origin}/compare?ids=${displayedIds.join(',')}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be unavailable in insecure contexts; fallback prompt
      window.prompt('Copy comparison link:', url);
    }
  }

  function handleExportMarkdown() {
    if (companies.length === 0) return;
    const headers = ['Metric', ...companies.map((c) => escapeMarkdownCell(c.name))];
    const separator = headers.map(() => '---');
    const rowSpecs: Array<{ label: string; value: (c: CompanyWithJobs) => string }> = [
      { label: 'One-liner', value: (c) => c.one_liner || '—' },
      { label: 'Source', value: (c) => sourceLabel(c.source) },
      { label: 'Batch / Cohort', value: (c) => c.batch || '—' },
      { label: 'Status', value: (c) => c.status || '—' },
      { label: 'Team size', value: (c) => formatTeamSize(c) },
      { label: 'Funding / Valuation', value: (c) => formatFundingSummary(c) },
      { label: 'Hiring', value: (c) => formatHiringText(c) },
      { label: 'HQ Location & Country', value: (c) => formatLocationSummary(c) },
      {
        label: 'Industries & Tags',
        value: (c) => {
          const items = Array.from(
            new Set([
              ...(c.industry ? [c.industry] : []),
              ...(c.subindustry && c.subindustry !== c.industry ? [c.subindustry] : []),
              ...parseListField(c.industries),
              ...parseListField(c.tags),
            ]),
          );
          return items.length ? items.join(', ') : '—';
        },
      },
      { label: 'Year founded', value: (c) => (c.year_founded ? String(c.year_founded) : '—') },
      { label: 'Website', value: (c) => safeWebsiteUrl(c.website) || '—' },
      {
        label: 'ExploreYC Profile',
        value: (c) =>
          c.slug
            ? `https://exploreyc.com/company/${encodeURIComponent(c.slug)}`
            : `https://exploreyc.com/database?search=${encodeURIComponent(c.name)}`,
      },
    ];

    const lines = [
      `# Startup Comparison (${companies.map((c) => c.name).join(' vs ')})`,
      '',
      `Shareable link: https://exploreyc.com/compare?ids=${displayedIds.join(',')}`,
      '',
      `| ${headers.join(' | ')} |`,
      `| ${separator.join(' | ')} |`,
      ...rowSpecs.map(
        (spec) =>
          `| ${escapeMarkdownCell(spec.label)} | ${companies
            .map((c) => escapeMarkdownCell(spec.value(c)))
            .join(' | ')} |`,
      ),
    ];
    downloadBlob('exploreyc-compare.md', lines.join('\n'), 'text/markdown;charset=utf-8');
  }

  function handleExportCsv() {
    if (companies.length === 0) return;
    const headers = [
      'ID',
      'Name',
      'Source',
      'One-liner',
      'Batch / Cohort',
      'Status',
      'Team size',
      'Total raised (USD)',
      'Last round',
      'Valuation (USD)',
      'Hiring',
      'Location',
      'Country',
      'Primary Industry',
      'Industries & Tags',
      'Year founded',
      'Website',
    ];
    const rows = companies.map((c) => {
      const tags = Array.from(
        new Set([...parseListField(c.industries), ...parseListField(c.tags)]),
      ).join('; ');
      const lastRound = [
        c.funding_last_round_name,
        formatUsd(c.funding_last_round_usd),
        c.funding_last_round_date,
      ]
        .filter(Boolean)
        .join(' · ');
      return [
        String(c.id),
        c.name,
        sourceLabel(c.source),
        c.one_liner || '',
        c.batch || '',
        c.status || '',
        c.team_size ? String(c.team_size) : '',
        c.funding_total_usd ? String(c.funding_total_usd) : '',
        lastRound,
        c.valuation_usd ? String(c.valuation_usd) : '',
        formatHiringText(c),
        c.all_locations || '',
        c.country || '',
        c.industry || '',
        tags,
        c.year_founded ? String(c.year_founded) : '',
        safeWebsiteUrl(c.website) || '',
      ].map(escapeCsvCell);
    });
    const csv = [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
    downloadBlob('exploreyc-compare.csv', csv, 'text/csv;charset=utf-8');
  }

  const worldUrl = `/world?ids=${displayedIds.join(',')}`;
  const overflowCount = (batchCompanies?.length ?? 0) - companies.length;

  return (
    <div className="mx-auto max-w-[1480px] px-4 pb-24 pt-6 sm:px-7 lg:pt-10">
      <Helmet>
        <title>Compare Startups Side by Side — Funding, Team &amp; Hiring | ExploreYC</title>
        <meta
          name="description"
          content="Compare startups side by side across Y Combinator, a16z, Speedrun, Antler, 20VC, Product Hunt, and Hacker News — funding, team size, hiring status, cohort, and HQ location."
        />
      </Helmet>

      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-sans text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Compare startups
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Side-by-side startup metrics across funding, team size, hiring, and location. Pick 2 to{' '}
            <span className="font-mono tabular-nums">{MAX_DISPLAY}</span> companies.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {companies.length >= 2 && companies.length < MAX_DISPLAY && (
            <button
              type="button"
              onClick={() => setPickerOpen((prev) => !prev)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-md bg-[#ff6600] px-3.5 text-xs font-semibold text-black transition-colors hover:bg-[#ff8030]"
            >
              <Plus className="h-4 w-4" />
              {pickerOpen ? 'Close picker' : 'Add startup'}
            </button>
          )}

          {displayedIds.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    Copied link
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                    Copy link
                  </>
                )}
              </button>

              <Link
                to={worldUrl}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-[var(--w-accent-ink)] transition-colors hover:bg-muted"
              >
                <Earth className="h-3.5 w-3.5" />
                Open on World globe
              </Link>

              <button
                type="button"
                onClick={handleExportMarkdown}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
              >
                <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                Export Markdown
              </button>

              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
              >
                <Download className="h-3.5 w-3.5 text-muted-foreground" />
                Export CSV
              </button>
            </>
          )}
        </div>
      </header>

      {overflowCount > 0 && (
        <p role="status" className="mb-4 text-xs text-muted-foreground">
          Showing the first <span className="font-mono tabular-nums">{MAX_DISPLAY}</span> of{' '}
          <span className="font-mono tabular-nums">{batchCompanies?.length}</span> requested
          companies side by side.
        </p>
      )}

      {showPicker && companies.length < MAX_DISPLAY && (
        <section
          aria-label="Add startup to comparison"
          className="mb-6 rounded-xl border border-border bg-card p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="font-sans text-base font-semibold tracking-tight text-foreground">
                {companies.length === 0
                  ? 'Select startups to compare'
                  : companies.length === 1
                    ? 'Add another startup to compare'
                    : `Add startup (${companies.length}/${MAX_DISPLAY})`}
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Search across YC, a16z, Product Hunt, and Hacker News listings.
              </p>
            </div>
            {companies.length >= 2 && (
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                aria-label="Close startup picker"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by startup name, industry, or description…"
              aria-label="Search startups to add to comparison"
              className="h-10 w-full rounded-md border border-border bg-background pl-9 pr-9 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none"
            />
            {searchInput && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchInput('')}
                className="absolute right-0 top-0 grid h-10 w-10 place-items-center text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="mt-3">
            {searching ? (
              <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Searching startups…
              </div>
            ) : !searchResults || searchResults.length === 0 ? (
              <p className="py-4 text-xs text-muted-foreground">
                No matching startups found. Try a broader query.
              </p>
            ) : (
              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {searchResults.map((candidate) => {
                  const alreadyAdded = selectedIdSet.has(candidate.id);
                  return (
                    <li
                      key={candidate.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background p-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <CompanyLogo
                          src={candidate.small_logo_thumb_url}
                          name={candidate.name}
                          className="h-8 w-8"
                          rounded="rounded-md"
                          letterClass="text-xs"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-sm font-medium text-foreground">
                              {candidate.name}
                            </span>
                            <SourceBadge source={candidate.source} size="sm" />
                          </div>
                          <div className="truncate text-xs text-muted-foreground">
                            {[candidate.batch, candidate.industry].filter(Boolean).join(' · ') ||
                              candidate.one_liner ||
                              'Startup'}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={alreadyAdded || companies.length >= MAX_DISPLAY}
                        onClick={() => addCompany(candidate.id)}
                        className={
                          alreadyAdded
                            ? 'shrink-0 rounded-md border border-border px-2.5 py-1 text-xs font-medium text-muted-foreground'
                            : 'shrink-0 rounded-md bg-[#ff6600] px-2.5 py-1 text-xs font-semibold text-black transition-colors hover:bg-[#ff8030] disabled:opacity-40'
                        }
                      >
                        {alreadyAdded ? 'Added' : 'Add'}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      )}

      {requestedIds.length > 0 && batchLoading ? (
        <div
          role="status"
          className="grid min-h-64 place-items-center rounded-xl border border-border bg-card"
        >
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading comparison…
          </div>
        </div>
      ) : batchError && requestedIds.length > 0 ? (
        <div
          role="alert"
          className="rounded-xl border border-border bg-card p-10 text-center"
        >
          <p className="text-sm text-foreground mb-3">
            Could not load the selected startups.
          </p>
          <button
            type="button"
            onClick={() => void refetchBatch()}
            className="inline-flex min-h-10 items-center rounded-md bg-[#ff6600] px-4 text-xs font-semibold text-black hover:bg-[#ff8030]"
          >
            Try again
          </button>
        </div>
      ) : requestedIds.length > 0 && companies.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-10 text-center">
          <p className="text-sm text-foreground mb-2">
            None of the requested startup IDs were found.
          </p>
          <button
            type="button"
            onClick={() => updateIds([])}
            className="inline-flex min-h-9 items-center rounded-md border border-border px-3 text-xs font-medium hover:bg-muted"
          >
            Clear selection
          </button>
        </div>
      ) : companies.length > 0 ? (
        <section
          aria-label="Startup comparison table"
          className="overflow-hidden rounded-xl border border-border bg-card"
        >
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  <th
                    scope="col"
                    className="sticky left-0 z-20 min-w-[165px] w-[185px] border-r border-border bg-card px-4 py-4 align-bottom text-xs font-medium text-muted-foreground"
                  >
                    Company ({companies.length}/{MAX_DISPLAY})
                  </th>
                  {companies.map((c) => {
                    const watched = isWatched(c.id);
                    const watchBlocked = watchlistFull && !watched;
                    const profileHref = c.slug
                      ? `/company/${encodeURIComponent(c.slug)}`
                      : `/database?search=${encodeURIComponent(c.name)}`;
                    return (
                      <th
                        key={c.id}
                        scope="col"
                        className="min-w-[230px] border-r border-border last:border-r-0 px-4 py-4 align-top font-normal"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-3">
                            <CompanyLogo
                              src={c.small_logo_thumb_url}
                              name={c.name}
                              className="h-10 w-10"
                              rounded="rounded-lg"
                            />
                            <div className="min-w-0">
                              <Link
                                to={profileHref}
                                className="block truncate font-sans text-base font-semibold tracking-tight text-foreground hover:text-[var(--w-accent-ink)] hover:underline"
                              >
                                {c.name}
                              </Link>
                              <div className="mt-1 flex items-center gap-1.5">
                                <SourceBadge source={c.source} size="sm" />
                                <MergedSourceBadges sources={c.merged_sources} size="sm" />
                              </div>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              aria-pressed={watched}
                              disabled={watchBlocked}
                              onClick={() => toggleWatch(c)}
                              title={
                                watchBlocked
                                  ? 'Terminal watchlist full'
                                  : watched
                                    ? 'Watching in Terminal'
                                    : 'Watch in Terminal'
                              }
                              aria-label={
                                watched
                                  ? `Remove ${c.name} from Terminal watchlist`
                                  : `Watch ${c.name} in Terminal`
                              }
                              className={`grid h-8 w-8 place-items-center rounded-md transition-colors hover:bg-muted disabled:opacity-40 ${
                                watched ? 'text-[var(--w-accent-ink)]' : 'text-muted-foreground'
                              }`}
                            >
                              <Star className="h-4 w-4" fill={watched ? 'currentColor' : 'none'} />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeCompany(c.id)}
                              title={`Remove ${c.name}`}
                              aria-label={`Remove ${c.name} from comparison`}
                              className="grid h-8 w-8 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>

              <tbody className="divide-y divide-border">
                {/* One-liner */}
                <tr>
                  <th
                    scope="row"
                    className="sticky left-0 z-10 border-r border-border bg-card px-4 py-3.5 align-top text-xs font-medium text-muted-foreground"
                  >
                    One-liner
                  </th>
                  {companies.map((c) => (
                    <td
                      key={c.id}
                      className="border-r border-border last:border-r-0 px-4 py-3.5 align-top text-sm text-foreground leading-relaxed"
                    >
                      {c.one_liner || <span className="text-muted-foreground">—</span>}
                    </td>
                  ))}
                </tr>

                {/* Source */}
                <tr>
                  <th
                    scope="row"
                    className="sticky left-0 z-10 border-r border-border bg-card px-4 py-3.5 align-top text-xs font-medium text-muted-foreground"
                  >
                    Source
                  </th>
                  {companies.map((c) => (
                    <td
                      key={c.id}
                      className="border-r border-border last:border-r-0 px-4 py-3.5 align-top"
                    >
                      <SourceBadge source={c.source} showLabel />
                    </td>
                  ))}
                </tr>

                {/* Batch / Cohort */}
                <tr>
                  <th
                    scope="row"
                    className="sticky left-0 z-10 border-r border-border bg-card px-4 py-3.5 align-top text-xs font-medium text-muted-foreground"
                  >
                    Batch / Cohort
                  </th>
                  {companies.map((c) => (
                    <td
                      key={c.id}
                      className="border-r border-border last:border-r-0 px-4 py-3.5 align-top font-mono text-xs tabular-nums text-foreground"
                    >
                      {c.batch || <span className="text-muted-foreground">—</span>}
                    </td>
                  ))}
                </tr>

                {/* Status */}
                <tr>
                  <th
                    scope="row"
                    className="sticky left-0 z-10 border-r border-border bg-card px-4 py-3.5 align-top text-xs font-medium text-muted-foreground"
                  >
                    Status
                  </th>
                  {companies.map((c) => (
                    <td
                      key={c.id}
                      className="border-r border-border last:border-r-0 px-4 py-3.5 align-top text-xs font-medium"
                    >
                      {!c.status ? (
                        <span className="text-muted-foreground">—</span>
                      ) : c.status === 'Active' ? (
                        <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-md border border-border bg-muted/40 px-2 py-0.5 text-foreground">
                          {c.status}
                        </span>
                      )}
                    </td>
                  ))}
                </tr>

                {/* Team size */}
                <tr>
                  <th
                    scope="row"
                    className="sticky left-0 z-10 border-r border-border bg-card px-4 py-3.5 align-top text-xs font-medium text-muted-foreground"
                  >
                    Team size
                  </th>
                  {companies.map((c) => (
                    <td
                      key={c.id}
                      className="border-r border-border last:border-r-0 px-4 py-3.5 align-top font-mono text-xs tabular-nums text-foreground"
                    >
                      {formatTeamSize(c)}
                    </td>
                  ))}
                </tr>

                {/* Funding / Last round / Valuation */}
                <tr>
                  <th
                    scope="row"
                    className="sticky left-0 z-10 border-r border-border bg-card px-4 py-3.5 align-top text-xs font-medium text-muted-foreground"
                  >
                    Funding / Valuation
                  </th>
                  {companies.map((c) => {
                    const total = formatUsd(c.funding_total_usd);
                    const lastUsd = formatUsd(c.funding_last_round_usd);
                    const valuation = formatUsd(c.valuation_usd);
                    const hasLastRound = Boolean(c.funding_last_round_name || lastUsd);
                    const hasAny = Boolean(total || hasLastRound || valuation);
                    return (
                      <td
                        key={c.id}
                        className="border-r border-border last:border-r-0 px-4 py-3.5 align-top"
                      >
                        {!hasAny ? (
                          <span className="text-xs text-muted-foreground">—</span>
                        ) : (
                          <div className="space-y-1 text-xs">
                            {total && (
                              <div className="font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                                {total} raised
                              </div>
                            )}
                            {hasLastRound && (
                              <div className="text-muted-foreground">
                                Last round:{' '}
                                <span className="font-mono tabular-nums text-foreground">
                                  {[c.funding_last_round_name, lastUsd].filter(Boolean).join(' · ')}
                                </span>
                                {c.funding_last_round_date && (
                                  <span className="font-mono tabular-nums">
                                    {' '}
                                    ({c.funding_last_round_date})
                                  </span>
                                )}
                              </div>
                            )}
                            {valuation && (
                              <div className="text-muted-foreground">
                                Valuation:{' '}
                                <span className="font-mono tabular-nums text-foreground">
                                  {valuation}
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>

                {/* Hiring status */}
                <tr>
                  <th
                    scope="row"
                    className="sticky left-0 z-10 border-r border-border bg-card px-4 py-3.5 align-top text-xs font-medium text-muted-foreground"
                  >
                    Hiring status
                  </th>
                  {companies.map((c) => {
                    const jobs = getOpenJobsCount(c);
                    return (
                      <td
                        key={c.id}
                        className="border-r border-border last:border-r-0 px-4 py-3.5 align-top text-xs"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          {c.is_hiring ? (
                            <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                              <Check className="h-3.5 w-3.5" />
                              Hiring
                            </span>
                          ) : c.is_hiring === false ? (
                            <span className="text-muted-foreground">Not hiring</span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                          {jobs != null && (
                            <span className="rounded-md border border-border bg-muted/40 px-1.5 py-0.5 font-mono tabular-nums text-foreground">
                              {jobs} {jobs === 1 ? 'open job' : 'open jobs'}
                            </span>
                          )}
                        </div>
                      </td>
                    );
                  })}
                </tr>

                {/* HQ Location & Country */}
                <tr>
                  <th
                    scope="row"
                    className="sticky left-0 z-10 border-r border-border bg-card px-4 py-3.5 align-top text-xs font-medium text-muted-foreground"
                  >
                    HQ Location &amp; Country
                  </th>
                  {companies.map((c) => (
                    <td
                      key={c.id}
                      className="border-r border-border last:border-r-0 px-4 py-3.5 align-top text-xs text-foreground"
                    >
                      {formatLocationSummary(c)}
                    </td>
                  ))}
                </tr>

                {/* Primary Industry & Industries/Tags */}
                <tr>
                  <th
                    scope="row"
                    className="sticky left-0 z-10 border-r border-border bg-card px-4 py-3.5 align-top text-xs font-medium text-muted-foreground"
                  >
                    Industry &amp; Tags
                  </th>
                  {companies.map((c) => {
                    const pills = Array.from(
                      new Set([
                        ...(c.subindustry && c.subindustry !== c.industry ? [c.subindustry] : []),
                        ...parseListField(c.industries).filter((x) => x !== c.industry),
                        ...parseListField(c.tags).filter((x) => x !== c.industry),
                      ]),
                    ).slice(0, 6);
                    return (
                      <td
                        key={c.id}
                        className="border-r border-border last:border-r-0 px-4 py-3.5 align-top"
                      >
                        {!c.industry && pills.length === 0 ? (
                          <span className="text-xs text-muted-foreground">—</span>
                        ) : (
                          <div className="space-y-1.5">
                            {c.industry && (
                              <div className="text-xs font-medium text-foreground">
                                {c.industry}
                              </div>
                            )}
                            {pills.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {pills.map((tag) => (
                                  <span
                                    key={tag}
                                    className="rounded-md border border-border bg-muted/40 px-2 py-0.5 text-[11px] text-muted-foreground"
                                  >
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>

                {/* Year founded */}
                <tr>
                  <th
                    scope="row"
                    className="sticky left-0 z-10 border-r border-border bg-card px-4 py-3.5 align-top text-xs font-medium text-muted-foreground"
                  >
                    Year founded
                  </th>
                  {companies.map((c) => (
                    <td
                      key={c.id}
                      className="border-r border-border last:border-r-0 px-4 py-3.5 align-top font-mono text-xs tabular-nums text-foreground"
                    >
                      {c.year_founded ? c.year_founded : <span className="text-muted-foreground">—</span>}
                    </td>
                  ))}
                </tr>

                {/* Website link */}
                <tr>
                  <th
                    scope="row"
                    className="sticky left-0 z-10 border-r border-border bg-card px-4 py-3.5 align-top text-xs font-medium text-muted-foreground"
                  >
                    Website
                  </th>
                  {companies.map((c) => {
                    const url = safeWebsiteUrl(c.website);
                    return (
                      <td
                        key={c.id}
                        className="border-r border-border last:border-r-0 px-4 py-3.5 align-top text-xs"
                      >
                        {url ? (
                          <a
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-[var(--w-accent-ink)] hover:underline"
                          >
                            {displayHost(url)}
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}

export default ComparePage;
