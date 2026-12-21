import { Fragment, useEffect, useRef, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { BrandLoader } from '../components/ui/BrandLoader';
import {
  ArrowDown, ArrowUp, ArrowUpDown, Check, ChevronLeft, ChevronRight,
  Download, Earth, ExternalLink, Search, SlidersHorizontal, SquareTerminal, Star, X,
} from 'lucide-react';
import { apiClient, type Company, type CompanyFilter } from '../lib/api';
import worldApi from '../lib/worldApi';
import { useWatchlist } from '../lib/terminalWatchlist';
import { useApp } from '../contexts/AppContext';
import { SourceBadge, sourceLabel } from '../components/ui/SourceBadge';
import { CompanyLogo } from '../components/ui/CompanyLogo';
import { batchSortKey } from '../components/world/globe/batchOrder';
import SponsorSlot from '../components/SponsorSlot';
import { AcceleratorBanner } from '../components/AcceleratorBanner';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '../components/ui/dialog';

const PAGE_SIZE = 50;
const button = 'inline-flex items-center justify-center gap-2 min-h-10 rounded-md border border-border px-3 text-xs font-medium transition-colors hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed';
const control = 'h-10 min-w-0 w-full rounded-md border border-border bg-background px-2 text-sm focus-visible:outline-orange-500';
const highlight = 'text-orange-800 dark:text-orange-400';

const labels = {
  name: 'Company', source: 'Source', industry: 'Industry', country: 'Country', batch: 'Cohort / Batch',
  status: 'Status', team_size: 'Team', is_hiring: 'Hiring', stage: 'Stage',
  funding_total_usd: 'Total raised', funding_last_round_name: 'Last round',
  employee_count: 'Employees', employee_growth_6m: '6m growth',
  top_company: 'Top featured', nonprofit: 'Nonprofit', founders: 'Founders', year_founded: 'Founded',
  exit_type: 'Exit', subindustry: 'Subindustry', all_locations: 'Location', website: 'Website',
} satisfies Partial<Record<keyof Company, string>>;
type Field = keyof typeof labels;
type Sort = { key: Field; desc: boolean };
const views = {
  Overview: ['name', 'source', 'industry', 'country', 'batch', 'team_size', 'is_hiring', 'status', 'website'],
  Funding: ['name', 'funding_total_usd', 'funding_last_round_name', 'stage', 'employee_count', 'employee_growth_6m', 'exit_type'],
  Profile: ['name', 'founders', 'year_founded', 'subindustry', 'all_locations', 'top_company', 'nonprofit', 'website'],
  'All fields': Object.keys(labels) as Field[],
} satisfies Record<string, Field[]>;
type View = keyof typeof views;
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 });
const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

function sortPage(rows: Company[], sort?: Sort) {
  if (!sort) return rows;
  const { key, desc } = sort;
  // The backend paginates before returning rows. Never imply a global sort.
  return [...rows].sort((a, b) => {
    const x = a[key], y = b[key];
    if (x == null || x === '') return y == null || y === '' ? 0 : 1;
    if (y == null || y === '') return -1;
    const order = key === 'batch' ? batchSortKey(a.batch) - batchSortKey(b.batch)
      : typeof x === 'number' && typeof y === 'number' ? x - y
      : collator.compare(String(x), String(y));
    return desc ? -order : order;
  });
}

function Detail({ row, field }: { row: Company; field: Field }) {
  const value = row[field];
  if (value == null || value === '') return <span className="text-muted-foreground">—</span>;
  if (field === 'website') {
    const url = row.website.trim();
    return (
      <a href={/^https?:\/\//i.test(url) ? url : 'https://' + url} target="_blank" rel="noopener noreferrer"
        aria-label={'Visit ' + row.name} className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground">
        Visit <ExternalLink size={13} />
      </a>
    );
  }
  if (field === 'source') return (
    <span className="inline-flex items-center gap-2">
      <SourceBadge source={row.source} />{sourceLabel(row.source)}
    </span>
  );
  if (field === 'status' && value === 'Active') return (
    <span className="inline-flex items-center gap-1.5 text-emerald-800 dark:text-emerald-400">
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Active
    </span>
  );
  if (field === 'funding_total_usd') return <span className="font-mono">{money.format(Number(value))}</span>;
  if (field === 'employee_growth_6m') return <span className="font-mono">{(Number(value) * 100).toFixed(1)}%</span>;
  if (field === 'exit_type') return <>{[value, row.ticker_symbol || row.acquirer].filter(Boolean).join(' · ')}</>;
  if (field === 'is_hiring' || field === 'top_company' || field === 'nonprofit') {
    return value ? <span className="text-emerald-800 dark:text-emerald-400">Yes</span> : <span className="text-muted-foreground">No</span>;
  }
  if (typeof value === 'number') return <span className="font-mono">{value.toLocaleString()}</span>;
  return <span className="block max-w-[190px] truncate" title={String(value)}>{String(value)}</span>;
}

function CompanyName({ row }: { row: Company }) {
  const { setSelectedCompany } = useApp();
  const content = (
    <>
      <CompanyLogo name={row.name} src={row.small_logo_thumb_url} className="h-8 w-8" />
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold">{row.name}</span>
        {row.one_liner && <span className="mt-0.5 block truncate text-xs text-muted-foreground">{row.one_liner}</span>}
      </span>
    </>
  );
  const style = 'flex min-w-0 flex-1 items-center gap-3 text-left hover:underline';
  return row.slug
    ? <Link className={style} title={row.one_liner} to={'/company/' + encodeURIComponent(row.slug)}>{content}</Link>
    : <button className={style} onClick={() => setSelectedCompany(row)}>{content}</button>;
}

const interestKey = 'yc_feature_interest_db-export';

function ExportRequest({ onClose }: { onClose: () => void }) {
  const [status, setStatus] = useState<'idle' | 'sending' | 'done' | 'error'>(() => {
    try { return localStorage.getItem(interestKey) === 'true' ? 'done' : 'idle'; }
    catch { return 'idle'; }
  });
  async function submit(email: string) {
    setStatus('sending');
    try {
      let id = localStorage.getItem('roadmap-user-id');
      if (!id) {
        id = 'user-' + Math.random().toString(36).slice(2, 11);
        localStorage.setItem('roadmap-user-id', id);
      }
      await apiClient.submitFeatureInterest({ feature: 'db-export', email: email.trim() || undefined, user_identifier: id });
      setStatus('done');
      localStorage.setItem(interestKey, 'true');
    } catch { setStatus('error'); }
  }
  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Request data export</DialogTitle>
          <DialogDescription>CSV and JSON downloads are paused. You can still access data through the <Link className="underline" to="/api-docs">REST API</Link>.</DialogDescription>
        </DialogHeader>
        {status === 'done' ? <p role="status">Thanks, we recorded your request.</p> : (
          <form className="grid gap-3" onSubmit={event => {
            event.preventDefault();
            void submit(String(new FormData(event.currentTarget).get('email') || ''));
          }}>
            <label className="text-sm">Email for availability updates (optional)
              <input type="email" name="email" className={control + ' mt-2'} autoComplete="email" />
            </label>
            <button disabled={status === 'sending'} className={button}>{status === 'sending' ? 'Sending…' : 'Request export'}</button>
            {status === 'error' && <p role="alert">Couldn’t save your request. Please try again.</p>}
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function DatabasePage() {
  const { stats } = useApp();
  const { has, toggle, full, saved } = useWatchlist();
  const { data: promoData } = useQuery({
    queryKey: ['world', 'promotions', 'world'],
    queryFn: () => worldApi.getActivePromotions(),
    staleTime: 60_000,
    refetchInterval: 60_000,
  });
  const hasSponsor = Boolean(promoData?.sponsors[0]);
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState<View>('Overview');
  const [sort, setSort] = useState<Sort>();
  const [mobileFilters, setMobileFilters] = useState(false);
  const results = useRef<HTMLDivElement>(null);
  const query = params.get('search') || '';
  const [search, setSearch] = useState(query);
  useEffect(() => {
    if (query === search) return;
    const timer = window.setTimeout(() => setSearch(query), 250);
    return () => window.clearTimeout(timer);
  }, [query, search]);

  function update(changes: Record<string, string>, replace = false) {
    const next = new URLSearchParams(params);
    if (!('page' in changes) && !('export' in changes)) next.delete('page');
    for (const [key, val] of Object.entries(changes)) {
      if (val) next.set(key, val);
      else next.delete(key);
    }
    setParams(next, { replace });
  }
  const source = params.get('source') || 'all';
  const pageNumber = Number(params.get('page'));
  const page = Number.isSafeInteger(pageNumber) && pageNumber > 0 && pageNumber <= 1_000_000 ? pageNumber : 1;
  const batch = params.get('batch') || '';
  const industry = params.get('industry') || '';
  const country = params.get('country') || '';
  const toggles = { is_hiring: 'Hiring', top_company: 'Top startups', has_logo: 'With logo' };
  const enabled = (key: string) => ['true', '1'].includes(params.get(key) || '');
  const active = [source !== 'all', batch, industry, country, ...Object.keys(toggles).map(enabled)].filter(Boolean).length;
  const filters: CompanyFilter = {
    source, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE,
    ...(search.trim() && { search: search.trim() }),
    ...(batch && { batch }), ...(industry && { industry }), ...(country && { country }),
    ...(enabled('is_hiring') && { is_hiring: true }),
    ...(enabled('top_company') && { top_company: true }),
    has_logo: enabled('has_logo'),
  };
  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: ['companies-table', filters],
    queryFn: () => apiClient.getCompanies(filters).then(r => r.data),
    enabled: query === search,
    staleTime: 300_000,
  });
  const { data: sources } = useQuery({
    queryKey: ['sources'],
    queryFn: () => apiClient.getSources().then(r => r.data.sources),
    staleTime: 1_800_000,
  });
  // Bootstrap stats are only the top ten values. Keep them as a fallback.
  const { data: countries } = useQuery({
    queryKey: ['database', 'countries'],
    queryFn: () => apiClient.getCountries().then(r => r.data.countries),
    staleTime: 1_800_000,
  });
  const { data: industries } = useQuery({
    queryKey: ['database', 'industries'],
    queryFn: () => apiClient.getIndustries().then(r => r.data.industries),
    staleTime: 1_800_000,
  });
  const loading = query !== search || (!data && isFetching);
  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const rows = sortPage(data?.companies || [], sort);
  const mapped = rows.filter(r => r.latitude != null && r.longitude != null);
  const columns = view === 'Overview' && source === 'a16z'
    ? (['name', 'industry', 'founders', 'stage', 'year_founded', 'exit_type', 'website'] satisfies Field[])
    : views[view];
  const options = [
    { key: 'industry', label: 'Industry', value: industry, list: industries ?? Object.keys(stats?.by_industry || {}).sort() },
    { key: 'country', label: 'Country', value: country, list: countries ?? Object.keys(stats?.by_country || {}).sort() },
    { key: 'batch', label: 'Cohort / Batch', value: batch, list: Object.keys(stats?.by_batch || {}).sort((a,b) => batchSortKey(b) - batchSortKey(a)) },
  ];
  function goToPage(next: number) {
    update({ page: next === 1 ? '' : String(next) });
    results.current?.scrollIntoView({ block: 'start' });
  }
  function watch(row: Company) {
    const watched = has(row.id);
    const blocked = full && !watched;
    const label = blocked ? 'Watchlist full. Remove a company in Terminal.' : watched ? 'Remove ' + row.name + ' from watchlist' : 'Watch ' + row.name;
    return (
      <button aria-pressed={watched} aria-label={label} title={label} disabled={blocked}
        onClick={() => toggle(row)}
        className={'grid h-10 w-9 shrink-0 place-items-center rounded hover:bg-muted disabled:opacity-40 ' + (watched ? 'text-orange-600 dark:text-orange-400' : 'text-muted-foreground')}>
        <Star size={16} fill={watched ? 'currentColor' : 'none'} />
      </button>
    );
  }
  return (
    <div className="mx-auto max-w-[1480px] px-4 pb-24 pt-6 sm:px-7 lg:pt-10">
      <Helmet>
        <title>Startup database — YC, a16z, Antler, Speedrun, 20VC &amp; Product Hunt | ExploreYC</title>
        <meta name="description" content="Searchable database of startups from Y Combinator, a16z, Speedrun, Antler, 20VC, Product Hunt & Hacker News — filter by source, batch, industry, country, funding & hiring. Free API available." />
        <link rel="canonical" href="https://exploreyc.com/database" />
        <script type="application/ld+json">
          {JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'Dataset',
            name: 'ExploreYC startup company database',
            description:
              'A database of startups from Y Combinator, a16z (Andreessen Horowitz), Product Hunt and Hacker News, with company name, batch, industry, country, team size, hiring status, founders and funding. Available via a free, open-source REST API.',
            url: 'https://exploreyc.com/database',
            keywords: ['Y Combinator', 'a16z', 'Product Hunt', 'Hacker News', 'startups', 'venture capital', 'company data', 'API'],
            creator: { '@type': 'Organization', name: 'ExploreYC', url: 'https://exploreyc.com/' },
            isAccessibleForFree: true,
            distribution: {
              '@type': 'DataDownload',
              encodingFormat: 'application/json',
              contentUrl: 'https://api.exploreyc.com/api/v1/companies',
            },
          })}
        </script>
      </Helmet>

      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Startup database</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {stats?.total_all_companies ? stats.total_all_companies.toLocaleString() + ' listings. ' : ''}
            Star companies to monitor them in Terminal.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button className={button} onClick={() => update({ export: 'open' }, true)}>
            <Download size={15} />Request export
          </button>
          <Link className="inline-flex min-h-10 items-center gap-2 rounded-md bg-foreground px-3 text-xs font-semibold text-background hover:opacity-85" to="/terminal">
            <SquareTerminal size={16} />Terminal
          </Link>
        </div>
      </header>
      {(full || !saved) && <p role="status" className={'mb-3 text-sm ' + highlight}>
        {full && 'Watchlist full. Remove a star to add another company. '}
        {!saved && 'Watchlist changes are only available for this session.'}
      </p>}

      <section aria-label="Company filters" className="mb-4 space-y-3">
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <Search size={18} className="absolute left-3 top-3 text-muted-foreground" />
            <input aria-label="Search company names and descriptions" value={query} onChange={event => update({ search: event.target.value }, true)}
              className={control + ' pl-10 pr-10 max-sm:text-base'} placeholder="Search companies and descriptions" />
            {query && <button aria-label="Clear search" onClick={() => update({ search: '' }, true)} className="absolute right-0 top-0 grid h-10 w-10 place-items-center">
              <X size={15} />
            </button>}
          </div>
          <button className={button + ' md:hidden'} aria-expanded={mobileFilters} aria-controls="db-filters" onClick={() => setMobileFilters(!mobileFilters)}>
            <SlidersHorizontal size={15} />Filters{active > 0 && ' (' + active + ')'}
          </button>
        </div>
        <div id="db-filters" className={mobileFilters ? 'block' : 'hidden md:block'}>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            <select className={control} aria-label="Source" value={source} onChange={event => {
              const next = event.target.value;
              update({ source: next, ...(!['yc', 'all'].includes(next) && { batch: '', top_company: '' }) });
            }}>
              <option value="all">All sources</option>
              {source !== 'all' && !sources?.some(s => s.key === source) && <option value={source}>{sourceLabel(source)}</option>}
              {sources?.filter(s => s.count > 0 || s.key === source).map(s => <option key={s.key} value={s.key}>{s.display_name} ({s.count.toLocaleString()})</option>)}
            </select>
            {options.map(({ key, label, value, list }) => (
              <select key={key} className={control} aria-label={label} value={value}
                onChange={event => update({ [key]: event.target.value })}>
                <option value="">{label}</option>
                {value && !list.includes(value) && <option value={value}>{value}</option>}
                {list.map(item => <option key={item} value={item}>{item}</option>)}
              </select>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1">
            {Object.entries(toggles).map(([key, label]) => (
              <label key={key} className="flex min-h-9 cursor-pointer items-center gap-2 text-xs">
                <input type="checkbox" className="h-4 w-4 accent-orange-600" checked={enabled(key)}
                  onChange={event => update({ [key]: event.target.checked ? 'true' : '', ...(key === 'top_company' && event.target.checked && { source: 'yc' }) })} />
                {label}
              </label>
            ))}
            {(active > 0 || query) && <button className={'flex min-h-9 items-center gap-1 text-xs hover:underline ' + highlight} onClick={() => setParams({})}>
              <X size={13} />Reset all
            </button>}
          </div>
        </div>
      </section>

      <section aria-label="Database results" ref={results} className="scroll-mt-24 rounded-lg border border-border">
        <div className="flex min-h-14 flex-wrap items-center justify-between gap-3 border-b border-border p-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-semibold tabular-nums" role="status">
              {loading ? 'Searching…' : isError && !data ? 'Unavailable' : total.toLocaleString() + (total === 1 ? ' result' : ' results')}
            </span>
            {!loading && rows.length > 0 && (mapped.length ? (
              <Link to={'/world?ids=' + mapped.map(r => r.id).join(',')} className={'inline-flex items-center gap-1.5 text-xs font-medium hover:underline ' + highlight}
                title="Companies on this page with coordinates">
                <Earth size={15} />Map {mapped.length} of {rows.length} on this page
              </Link>
            ) : <span className="text-xs text-muted-foreground">No coordinates on this page · <Link to="/world" className="underline">Explore World</Link></span>)}
          </div>
          <div className="hidden items-center gap-3 md:flex">
            {sort && <button className="flex items-center gap-1 text-xs hover:underline" onClick={() => setSort(undefined)}>
              Sorted on this page <X size={13} />
            </button>}
            <select className="rounded border border-border bg-background px-2 py-1.5 text-xs" aria-label="Column selection" value={view}
              onChange={event => { setView(event.target.value as View); setSort(undefined); }}>
              {Object.keys(views).map(value => <option key={value}>{value}</option>)}
            </select>
          </div>
        </div>
        {isError && data && <p role="alert" className="p-3 text-sm">Refresh failed. Showing previously loaded results.</p>}
        {loading ? (
          <BrandLoader label={query ? `Searching “${query}”` : 'Loading startups'} className="min-h-60" />
        ) : isError && !data ? (
          <div role="alert" className="py-16 text-center">
            <p className="mb-3">We couldn’t load companies.</p>
            <button className={button} onClick={() => void refetch()}>Try again</button>
          </div>
        ) : !rows.length ? (
          <div className="py-16 text-center">
            <p className="mb-3">{page > 1 ? 'No entries on this page.' : 'No companies match your filters.'}</p>
            <button className={button} onClick={() => page > 1 ? goToPage(1) : setParams({})}>{page > 1 ? 'First page' : 'Clear filters'}</button>
          </div>
        ) : (
          <>
            <ul className="divide-y divide-border md:hidden">
              {rows.map((row, idx) => (
                <Fragment key={row.id}>
                  <li className="p-3">
                    <div className="flex items-center gap-2">
                      <CompanyName row={row} />{watch(row)}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 pl-11 text-xs text-muted-foreground">
                      <span>{sourceLabel(row.source)}</span>
                      {row.industry && <span>{row.industry}</span>}
                      {row.country && <span>{row.country}</span>}
                      {!!row.is_hiring && <span className="inline-flex items-center gap-1 text-emerald-800 dark:text-emerald-400"><Check size={12} />Hiring</span>}
                    </div>
                  </li>
                  {hasSponsor && idx === Math.min(10, rows.length) - 1 && (
                    <li className="bg-muted/20 px-3 py-1.5">
                      <SponsorSlot placement="database" className="my-0" />
                    </li>
                  )}
                </Fragment>
              ))}
            </ul>
            <div key={page + view} className="hidden max-h-[68vh] overflow-auto md:block" tabIndex={0} role="region" aria-label="Scrollable company table">
              <table className="w-full border-separate border-spacing-0 whitespace-nowrap text-left text-xs tabular-nums">
                <caption className="sr-only">Company listings. Column headers sort the current page.</caption>
                <thead>
                  <tr>
                    {columns.map(field => {
                      const selected = sort?.key === field;
                      const Icon = selected ? sort.desc ? ArrowDown : ArrowUp : ArrowUpDown;
                      return (
                        <th key={field} scope="col" aria-sort={selected ? sort.desc ? 'descending' : 'ascending' : 'none'}
                          className={'sticky top-0 border-b border-border bg-muted px-3 ' + (field === 'name' ? 'left-0 z-20 border-r' : 'z-10')}>
                          <button className={'flex min-h-10 items-center gap-1 font-medium hover:underline ' + (selected ? highlight : '')}
                            title="Sort this page" onClick={() => setSort(selected && sort.desc ? undefined : { key: field, desc: selected })}>
                            {labels[field]}<Icon size={12} aria-hidden />
                          </button>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, idx) => (
                    <Fragment key={row.id}>
                      <tr className="group">
                        {columns.map(field => field === 'name' ? (
                          <th key={field} scope="row" className="sticky left-0 z-[1] border-b border-r border-border bg-background py-2 pl-1 pr-3 font-normal group-hover:bg-muted">
                            <div className="flex w-[265px] items-center gap-1 xl:w-[320px]">
                              {watch(row)}<CompanyName row={row} />
                            </div>
                          </th>
                        ) : (
                          <td key={field} className="border-b border-border px-3 py-2 group-hover:bg-muted">
                            <Detail row={row} field={field} />
                          </td>
                        ))}
                      </tr>
                      {hasSponsor && idx === Math.min(10, rows.length) - 1 && (
                        <tr className="bg-muted/20">
                          <td colSpan={columns.length} className="border-b border-border px-3 py-1.5">
                            <SponsorSlot placement="database" className="my-0" />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
            <nav aria-label="Results pages" className="flex flex-wrap items-center justify-between gap-2 border-t border-border p-3">
              <p className="hidden text-xs tabular-nums text-muted-foreground sm:block">
                {((page - 1) * PAGE_SIZE + 1).toLocaleString()}–{Math.min(page * PAGE_SIZE, total).toLocaleString()} of {total.toLocaleString()}
              </p>
              <div className="flex w-full items-center justify-between gap-3 sm:w-auto">
                <button className={button} disabled={page === 1} onClick={() => goToPage(page - 1)}><ChevronLeft size={14} />Prev</button>
                <span className="font-mono text-xs">{page} / {pages}</span>
                <button className={button} disabled={page >= pages} onClick={() => goToPage(page + 1)}>Next<ChevronRight size={14} /></button>
              </div>
            </nav>
          </>
        )}
      </section>
      <AcceleratorBanner compact className="mt-6" />
      {params.get('export') === 'open' && <ExportRequest onClose={() => update({ export: '' }, true)} />}
    </div>
  );
}
