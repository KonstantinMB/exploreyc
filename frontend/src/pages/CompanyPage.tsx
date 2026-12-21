import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import axios from 'axios';
import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  ExternalLink,
  Briefcase,
  Users,
  MapPin,
  TrendingUp,
  Globe,
  Building2,
  DollarSign,
  Calendar,
  UserCheck,
  Loader2,
  Share2,
  ArrowRight,
  Star,
  SquareTerminal,
} from 'lucide-react';
import { apiClient, type Company } from '../lib/api';
import { useWatchlist } from '../lib/terminalWatchlist';
import { Button } from '../components/ui/button';
import { CompanyResearch } from '../components/CompanyResearch';
import { SourceBadge, MergedSourceBadges, sourceLabel } from '../components/ui/SourceBadge';
import { CompanyLogo } from '../components/ui/CompanyLogo';
import { CompanySpace } from '../components/CompanySpace';
import SponsorSlot from '../components/SponsorSlot';

interface CompanyJob {
  job_url: string;
  pretty_job_title?: string;
  title?: string;
  pretty_job_type?: string;
  pretty_location_or_remote?: string;
  pretty_experience_level?: string;
  salary_min?: number | null;
  salary_max?: number | null;
}

interface CompanyJobsResponse {
  jobs: CompanyJob[];
  total?: number;
}

function formatLocations(allLocations: string, maxShow = 2): string {
  if (!allLocations?.trim()) return '';
  const locations = allLocations.split(/[;\n]+/).map((s) => s.trim()).filter(Boolean);
  if (locations.length <= maxShow) return locations.join(', ');
  const shown = locations.slice(0, maxShow).join(', ');
  return `${shown} +${locations.length - maxShow} more`;
}

function formatCurrency(amount: number): string {
  if (amount >= 1_000_000_000) {
    return `$${(amount / 1_000_000_000).toFixed(2)}B`;
  }
  if (amount >= 1_000_000) {
    return `$${(amount / 1_000_000).toFixed(1)}M`;
  }
  return `$${(amount / 1_000).toFixed(0)}K`;
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return '';
  try {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  } catch {
    return dateStr;
  }
}

export function CompanyPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const [company, setCompany] = useState<Company | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { has, toggle, full } = useWatchlist();

  useEffect(() => {
    if (!slug) {
      setError('No company slug provided');
      setLoading(false);
      return;
    }

    const fetchCompany = async () => {
      try {
        setLoading(true);
        setError(null);
        const response = await apiClient.getCompanyBySlug(slug);
        setCompany(response.data);
      } catch (err: unknown) {
        console.error('Error fetching company:', err);
        const detail = axios.isAxiosError<{ detail?: string }>(err)
          ? err.response?.data?.detail
          : undefined;
        setError(detail || 'Failed to load company');
      } finally {
        setLoading(false);
      }
    };

    fetchCompany();
  }, [slug]);

  // Fetch hiring jobs for this company
  const { data: jobsData } = useQuery<CompanyJobsResponse>({
    queryKey: ['company-jobs', company?.id],
    queryFn: async () => {
      if (!company?.id) return { jobs: [] };
      const response = await fetch(`/api/hiring/jobs/paginated?company_id=${company.id}&per_page=100`);
      if (!response.ok) throw new Error('Failed to fetch jobs');
      return response.json() as Promise<CompanyJobsResponse>;
    },
    enabled: !!company?.id,
    staleTime: 1000 * 60 * 60, // 1 hour
  });

  // Loading state
  if (loading) {
    return (
      <div className="min-h-[60vh] bg-background font-sans flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-10 w-10 animate-spin text-[var(--w-accent-ink)] mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">Loading company…</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error || !company) {
    return (
      <div className="min-h-[60vh] bg-background font-sans flex items-center justify-center p-4">
        <div className="text-center max-w-md rounded-xl border border-border bg-card p-8">
          <div className="w-16 h-16 mx-auto rounded-xl border border-destructive/30 bg-destructive/10 text-destructive flex items-center justify-center mb-5 font-mono text-2xl font-semibold">
            ?
          </div>
          <h2 className="text-2xl font-semibold tracking-tight text-foreground mb-2">
            Company Not Found
          </h2>
          <p className="text-sm text-muted-foreground mb-6">
            {error || 'This company does not exist'}
          </p>
          <Button
            onClick={() => navigate('/database')}
            className="rounded-md bg-[#ff6600] text-black font-semibold hover:bg-[#ff8030]"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Browse Database
          </Button>
        </div>
      </div>
    );
  }

  const tags = company.tags ? JSON.parse(company.tags) : [];
  const industries = company.industries ? JSON.parse(company.industries) : [];
  const watched = has(company.id);
  const watchBlocked = full && !watched;

  return (
    <>
      <Helmet>
        <title>{`${company.name} — Startup Profile, Funding & Hiring | ExploreYC`}</title>
        {company.one_liner && <meta name="description" content={company.one_liner} />}
      </Helmet>

      <div className="bg-background font-sans">
        <div className="container mx-auto px-4 py-10 md:py-12 max-w-4xl">
          {/* Breadcrumb */}
          <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-2 text-sm text-muted-foreground">
            <Link to="/database" className="hover:text-foreground transition-colors">
              Database
            </Link>
            <span>/</span>
            <span className="truncate text-foreground font-medium">{company.name}</span>
          </nav>

          {/* Company Header */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8"
          >
            <div className="flex flex-col sm:flex-row items-start gap-5 sm:gap-6 mb-6">
              <CompanyLogo
                src={company.small_logo_thumb_url}
                name={company.name}
                website={company.website}
                hideWhenMissing
                className="w-20 h-20 sm:w-24 sm:h-24"
                rounded="rounded-xl"
                letterClass="text-3xl sm:text-4xl"
              />
              <div className="flex-1 min-w-0">
                <h1 className="text-3xl md:text-4xl font-semibold tracking-tight text-[var(--w-accent-ink)] mb-2 break-words">
                  {company.name}
                </h1>
                <p className="text-base md:text-lg text-foreground mb-4 leading-relaxed">
                  {company.one_liner}
                </p>

                {/* Status Badges */}
                <div className="flex flex-wrap gap-2 items-center">
                  {company.merged_sources && company.merged_sources.length > 1 ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-border bg-muted/40 text-xs font-medium text-foreground">
                      <MergedSourceBadges sources={company.merged_sources} />
                      <span>{company.merged_sources.length} sources</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-border bg-muted/40 text-xs font-medium text-foreground">
                      <SourceBadge source={company.source} />
                      <span>{sourceLabel(company.source)}</span>
                    </span>
                  )}
                  {company.is_hiring && (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs font-medium">
                      <Briefcase className="h-3.5 w-3.5 mr-1.5" />
                      Hiring
                    </span>
                  )}
                  {company.top_company && (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-md border border-border bg-muted/40 text-foreground text-xs font-medium">
                      <TrendingUp className="h-3.5 w-3.5 mr-1.5 text-[var(--w-accent-ink)]" />
                      Top Company
                    </span>
                  )}
                  {company.batch && (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-md border border-border bg-muted/40 text-foreground text-xs font-mono tabular-nums font-medium">
                      {company.batch}
                    </span>
                  )}
                  {company.exit_type && (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-md border border-border bg-muted/40 text-foreground text-xs font-medium">
                      {company.exit_type}
                      {company.ticker_symbol ? `: ${company.ticker_symbol}` : company.acquirer ? ` → ${company.acquirer}` : ''}
                    </span>
                  )}
                  {company.status && company.status.trim() && (
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-md border text-xs font-mono font-medium ${
                        company.status.trim() === 'Active'
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                          : 'border-border bg-muted/40 text-foreground'
                      }`}
                    >
                      {company.status}
                    </span>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <Button
                    type="button"
                    variant={watched ? 'default' : 'outline'}
                    size="sm"
                    disabled={watchBlocked}
                    aria-pressed={watched}
                    onClick={() => toggle(company)}
                    className={
                      watched
                        ? 'rounded-md bg-[#ff6600] text-black font-semibold hover:bg-[#ff8030]'
                        : 'rounded-md border-border hover:border-[#ff6600]/40'
                    }
                  >
                    <Star className="mr-1.5 h-4 w-4" fill={watched ? 'currentColor' : 'none'} />
                    {watched ? 'Watching' : watchBlocked ? 'Watchlist full' : 'Watch in Terminal'}
                  </Button>
                  <Link
                    to="/terminal"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
                  >
                    <SquareTerminal className="h-3.5 w-3.5" />
                    Open Terminal
                  </Link>
                </div>
              </div>
            </div>
          </motion.div>

          <SponsorSlot placement="company" />

          {/* Main Content */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08 }}
            className="space-y-6"
          >
            {/* Key Metrics */}
            <div className="rounded-xl border border-border bg-card p-6">
              <h2 className="text-lg font-semibold tracking-tight mb-4 flex items-center gap-2 text-foreground">
                <Building2 className="h-5 w-5 text-[var(--w-accent-ink)]" />
                Company Details
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {company.all_locations && (
                  <div className="flex items-start gap-3">
                    <MapPin className="h-5 w-5 text-muted-foreground flex-shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-muted-foreground mb-1">Location</div>
                      <div className="text-sm text-foreground break-words">
                        {formatLocations(company.all_locations, 3)}
                      </div>
                    </div>
                  </div>
                )}
                {company.team_size > 0 && (
                  <div className="flex items-start gap-3">
                    <Users className="h-5 w-5 text-muted-foreground flex-shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-medium text-muted-foreground mb-1">Team Size</div>
                      <div className="text-sm text-foreground">
                        <span className="font-mono tabular-nums">{company.team_size}</span> people
                      </div>
                    </div>
                  </div>
                )}
                {company.industry && (
                  <div className="flex items-start gap-3">
                    <Building2 className="h-5 w-5 text-muted-foreground flex-shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-medium text-muted-foreground mb-1">Industry</div>
                      <div className="text-sm text-foreground">{company.industry}</div>
                    </div>
                  </div>
                )}
                {company.stage && (
                  <div className="flex items-start gap-3">
                    <TrendingUp className="h-5 w-5 text-muted-foreground flex-shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-medium text-muted-foreground mb-1">Stage</div>
                      <div className="text-sm text-foreground">{company.stage}</div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Funding Information */}
            {(company.funding_total_usd || company.funding_last_round_name) && (
              <div className="rounded-xl border border-border bg-card p-6">
                <h2 className="text-lg font-semibold tracking-tight mb-4 flex items-center gap-2 text-foreground">
                  <DollarSign className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  Funding Information
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {company.funding_total_usd && (
                    <div className="rounded-xl border border-border bg-muted/20 p-4">
                      <div className="text-xs text-muted-foreground mb-1.5 font-medium">
                        Total Raised
                      </div>
                      <div className="text-2xl md:text-3xl font-semibold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(company.funding_total_usd)}
                      </div>
                    </div>
                  )}
                  {company.funding_last_round_usd && (
                    <div className="rounded-xl border border-border bg-muted/20 p-4">
                      <div className="text-xs text-muted-foreground mb-1.5 font-medium">
                        Last Round
                      </div>
                      <div className="text-2xl md:text-3xl font-semibold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(company.funding_last_round_usd)}
                      </div>
                    </div>
                  )}
                  {company.valuation_usd && (
                    <div className="rounded-xl border border-border bg-muted/20 p-4">
                      <div className="text-xs text-muted-foreground mb-1.5 font-medium">
                        Valuation
                      </div>
                      <div className="text-2xl md:text-3xl font-semibold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(company.valuation_usd)}
                      </div>
                    </div>
                  )}
                  {company.funding_last_round_name && (
                    <div className="rounded-xl border border-border bg-muted/20 p-4">
                      <div className="text-xs text-muted-foreground mb-1.5 font-medium">
                        Round Type
                      </div>
                      <div className="text-base font-semibold text-foreground">
                        {company.funding_last_round_name}
                      </div>
                    </div>
                  )}
                  {company.funding_last_round_date && (
                    <div className="rounded-xl border border-border bg-muted/20 p-4">
                      <div className="text-xs text-muted-foreground mb-1.5 font-medium flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        Last Funding Date
                      </div>
                      <div className="text-base font-semibold font-mono tabular-nums text-foreground">
                        {formatDate(company.funding_last_round_date)}
                      </div>
                    </div>
                  )}
                  {company.investors_count && company.investors_count > 0 && (
                    <div className="rounded-xl border border-border bg-muted/20 p-4">
                      <div className="text-xs text-muted-foreground mb-1.5 font-medium flex items-center gap-1">
                        <UserCheck className="h-3 w-3" />
                        Investors
                      </div>
                      <div className="text-base font-semibold text-foreground">
                        <span className="font-mono tabular-nums">{company.investors_count}</span> investors
                      </div>
                    </div>
                  )}
                  {company.employee_count && company.employee_count > 0 && (
                    <div className="rounded-xl border border-border bg-muted/20 p-4">
                      <div className="text-xs text-muted-foreground mb-1.5 font-medium flex items-center gap-1">
                        <Users className="h-3 w-3" />
                        Employee Count
                      </div>
                      <div className="text-base font-semibold text-foreground">
                        <span className="font-mono tabular-nums">{company.employee_count.toLocaleString()}</span> employees
                      </div>
                    </div>
                  )}
                  {company.employee_growth_6m && (
                    <div className="rounded-xl border border-border bg-muted/20 p-4">
                      <div className="text-xs text-muted-foreground mb-1.5 font-medium">
                        6-Month Growth
                      </div>
                      <div className="text-base font-semibold font-mono tabular-nums text-foreground">
                        {company.employee_growth_6m > 0 ? '+' : ''}
                        {(company.employee_growth_6m * 100).toFixed(1)}%
                      </div>
                    </div>
                  )}
                </div>
                {company.coresignal_last_updated && (
                  <p className="text-xs text-muted-foreground mt-4 pt-4 border-t border-border">
                    Funding data last updated:{' '}
                    <span className="font-mono tabular-nums">
                      {formatDate(company.coresignal_last_updated)}
                    </span>
                  </p>
                )}
              </div>
            )}

            {/* Description */}
            {company.long_description && (
              <div className="rounded-xl border border-border bg-card p-6">
                <h2 className="text-lg font-semibold tracking-tight mb-3 text-foreground">
                  About {company.name}
                </h2>
                <p className="text-sm md:text-base text-foreground leading-relaxed whitespace-pre-wrap">
                  {company.long_description}
                </p>
              </div>
            )}

            {/* Industries & Tags */}
            {(industries.length > 0 || tags.length > 0) && (
              <div className="rounded-xl border border-border bg-card p-6">
                {industries.length > 0 && (
                  <div className={tags.length > 0 ? 'mb-6' : ''}>
                    <h3 className="text-base font-semibold tracking-tight mb-3 text-foreground">
                      Industries
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {industries.map((industry: string, index: number) => (
                        <span
                          key={index}
                          className="px-2.5 py-1 text-xs rounded-md border border-border bg-muted/40 text-foreground"
                        >
                          {industry}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {tags.length > 0 && (
                  <div>
                    <h3 className="text-base font-semibold tracking-tight mb-3 text-foreground">
                      Tags
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {tags.map((tag: string, index: number) => (
                        <span
                          key={index}
                          className="px-2.5 py-1 text-xs rounded-md border border-border bg-muted/40 text-[var(--w-accent-ink)] font-medium"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Sub-industry */}
            {company.subindustry && (
              <div className="rounded-xl border border-border bg-card p-4">
                <p className="text-sm">
                  <span className="font-medium text-foreground">Sub-industry:</span>{' '}
                  <span className="text-muted-foreground">{company.subindustry}</span>
                </p>
              </div>
            )}

            {/* Same-space peers and market shape */}
            <CompanySpace companyId={company.id} companyName={company.name} />

            {/* Company Intelligence Section */}
            <CompanyResearch companyName={company.name} />

            {/* Hiring Jobs Section */}
            {jobsData?.jobs && jobsData.jobs.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="rounded-xl border border-border bg-card p-6"
              >
                <h2 className="text-lg font-semibold tracking-tight mb-4 flex items-center gap-2 text-foreground">
                  <Briefcase className="h-5 w-5 text-[var(--w-accent-ink)]" />
                  <span>Open Positions</span>
                  <span className="font-mono tabular-nums text-muted-foreground text-base">
                    ({jobsData.total ?? jobsData.jobs.length})
                  </span>
                </h2>
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {jobsData.jobs.slice(0, 10).map((job, index) => (
                    <a
                      key={index}
                      href={job.job_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block group"
                    >
                      <div className="flex items-start justify-between p-3.5 border border-border rounded-xl bg-card hover:bg-muted/30 hover:border-[#ff6600]/40 transition-colors cursor-pointer">
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-sm text-foreground truncate group-hover:text-[var(--w-accent-ink)] transition-colors">
                            {job.pretty_job_title || job.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-muted-foreground">
                            {job.pretty_job_type && (
                              <span className="px-2 py-0.5 rounded-md border border-border bg-muted/40 text-foreground">
                                {job.pretty_job_type}
                              </span>
                            )}
                            {job.pretty_location_or_remote && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3 w-3" />
                                {job.pretty_location_or_remote}
                              </span>
                            )}
                            {job.pretty_experience_level && (
                              <span className="px-2 py-0.5 rounded-md border border-border bg-muted/40 text-foreground">
                                {job.pretty_experience_level}
                              </span>
                            )}
                          </div>
                          {job.salary_min && job.salary_max && (
                            <p className="text-sm font-mono tabular-nums text-[var(--w-accent-ink)] mt-2">
                              ${(job.salary_min / 1000).toFixed(0)}K – ${(job.salary_max / 1000).toFixed(0)}K
                            </p>
                          )}
                        </div>
                        <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-[var(--w-accent-ink)] flex-shrink-0 ml-4 mt-0.5 transition-colors" />
                      </div>
                    </a>
                  ))}
                </div>
                {(jobsData.total ?? 0) > 10 && (
                  <p className="text-xs text-muted-foreground text-center mt-3 pt-3 border-t border-border">
                    Showing <span className="font-mono tabular-nums">10</span> of{' '}
                    <span className="font-mono tabular-nums">{jobsData.total}</span> open positions
                  </p>
                )}
              </motion.div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-wrap gap-3 pt-2">
              {company.website && (
                <Button
                  asChild
                  className="flex-1 min-w-[200px] rounded-md bg-[#ff6600] text-black font-semibold hover:bg-[#ff8030]"
                  size="lg"
                >
                  <a href={company.website} target="_blank" rel="noopener noreferrer">
                    <Globe className="h-4 w-4 mr-2" />
                    Visit Website
                    <ExternalLink className="h-4 w-4 ml-2" />
                  </a>
                </Button>
              )}
              <Button
                onClick={() => navigate(`/share/company/${company.slug}`)}
                variant="outline"
                className="flex-1 min-w-[200px] rounded-md border-border hover:bg-muted font-medium"
                size="lg"
              >
                <Share2 className="h-4 w-4 mr-2" />
                Share Card
              </Button>
              <Button
                asChild
                variant="outline"
                className="flex-1 min-w-[200px] rounded-md border-border hover:bg-muted font-medium"
                size="lg"
              >
                <a
                  href={
                    company.source === 'a16z' && company.source_url
                      ? company.source_url
                      : `https://www.ycombinator.com/companies/${company.slug}`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  View on {company.source === 'a16z' ? 'a16z' : 'YC'}
                  <ExternalLink className="h-4 w-4 ml-2" />
                </a>
              </Button>
            </div>

            {/* Similar companies hint */}
            {company.industry && (
              <p className="text-xs text-muted-foreground text-center py-4">
                Find similar companies: Filter by{' '}
                <Link
                  to={`/database?industry=${encodeURIComponent(company.industry)}`}
                  className="text-[var(--w-accent-ink)] font-medium hover:underline"
                >
                  {company.industry}
                </Link>{' '}
                in the Database
              </p>
            )}
          </motion.div>
        </div>
      </div>
    </>
  );
}
