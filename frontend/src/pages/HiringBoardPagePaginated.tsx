import { useState } from 'react';
import { motion } from 'framer-motion';
import { Helmet } from 'react-helmet-async';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { TrendingUp, Building2, Briefcase, Zap, ChevronLeft, ChevronRight, BarChart3, ArrowRight, Lightbulb, Star } from 'lucide-react';
import { Card, CardContent } from '../components/ui/card';
import { apiClient } from '../lib/api';
import { JobCard } from '../components/hiring/JobCard';
import { JobFilters } from '../components/hiring/JobFilters';
import { HackerCard } from '../components/ui/hacker-card';
import { PageHeader } from '../components/ui/PageHeader';
import type { HiringFilters, JobWithCompany } from '../types/hiring';
import type { HiringAnalytics } from '../types/hiring-analytics';

export function HiringBoardPagePaginated() {
  const [filters, setFilters] = useState<HiringFilters>({
    roles: [],
    batches: [],
    locations: [],
    jobTypes: [],
    experienceLevels: [],
    remote: 'all',
    salaryMin: null,
    salaryMax: null,
    searchQuery: '',
  });

  const [sortBy, setSortBy] = useState<'recent' | 'salary_high' | 'salary_low'>('recent');
  const [currentPage, setCurrentPage] = useState(1);

  // Fetch hiring stats
  const { data: hiringStats } = useQuery({
    queryKey: ['hiring-stats'],
    queryFn: async () => {
      const response = await apiClient.getHiringStats();
      return response.data;
    },
    staleTime: 1000 * 60 * 60,
  });

  // Fetch hiring analytics for sidebars
  const { data: analytics } = useQuery({
    queryKey: ['hiring-analytics'],
    queryFn: async () => {
      const response = await fetch('/api/hiring/analytics');
      if (!response.ok) throw new Error('Failed to fetch analytics');
      return response.json() as Promise<HiringAnalytics>;
    },
    staleTime: 1000 * 60 * 60,
  });

  // Build query parameters
  const queryParams = new URLSearchParams();
  queryParams.set('page', String(currentPage));
  queryParams.set('per_page', '20');
  queryParams.set('sort_by', sortBy);

  if (filters.searchQuery) {
    queryParams.set('company_name', filters.searchQuery);
  }
  if (filters.roles.length > 0) {
    queryParams.set('role', filters.roles[0]); // First selected role
  }
  if (filters.locations.length > 0) {
    queryParams.set('location', filters.locations[0]); // First selected location
  }
  if (filters.batches.length > 0) {
    queryParams.set('batch', filters.batches[0]); // First selected batch
  }
  if (filters.jobTypes.length > 0) {
    queryParams.set('job_type', filters.jobTypes[0]); // First selected job type
  }
  if (filters.remote === 'yes') {
    queryParams.set('remote', 'true');
  } else if (filters.remote === 'no') {
    queryParams.set('remote', 'false');
  }

  // Fetch paginated jobs
  const { data: jobsData, isLoading, error } = useQuery({
    queryKey: ['hiring-jobs-paginated', currentPage, filters, sortBy],
    queryFn: async () => {
      const response = await fetch(
        `/api/hiring/jobs/paginated?${queryParams.toString()}`
      );
      if (!response.ok) throw new Error('Failed to fetch jobs');
      return response.json();
    },
    staleTime: 1000 * 60 * 60, // 1 hour
  });

  const handleFilterChange = (newFilters: HiringFilters) => {
    setFilters(newFilters);
    setCurrentPage(1); // Reset to first page when filters change
  };

  const handleSortChange = (newSort: 'recent' | 'salary_high' | 'salary_low') => {
    setSortBy(newSort);
    setCurrentPage(1); // Reset to first page when sort changes
  };

  const stats = hiringStats || {};
  const paginatedData = jobsData || { jobs: [], total: 0, page: 1, per_page: 20, total_pages: 1, has_next: false, has_prev: false };

  return (
    <>
      <Helmet>
        <title>
          {`Startup Hiring Board - ${paginatedData.total} Open Roles | ExploreYC`}
        </title>
        <meta
          name="description"
          content={`Explore ${paginatedData.total} job opportunities at venture-backed startups. Find roles in engineering, product, design, and more.`}
        />
        <meta property="og:title" content="Startup Hiring Board - Latest Jobs | ExploreYC" />
        <meta property="og:description" content={`${paginatedData.total} open positions at hiring startups`} />
        <meta name="keywords" content="startup jobs, startup careers, engineering jobs, product jobs, tech hiring" />
      </Helmet>

      <div className="min-h-screen bg-background font-sans">
        <div className="px-0 py-6 sm:px-0 lg:px-0">
          <div className="grid grid-cols-1 lg:grid-cols-[180px_1fr_180px] gap-2 lg:gap-2 max-w-7xl mx-auto">
            {/* Left Sidebar */}
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 }}
              className="hidden lg:flex flex-col gap-4"
            >
              {/* Job Seeker Tips */}
              <HackerCard className="p-4 sticky top-20">
                <div className="flex items-center gap-2 mb-3">
                  <Lightbulb className="h-4 w-4 text-[#FF6600]" />
                  <h3 className="text-sm font-semibold">Pro Tips</h3>
                </div>
                <ul className="space-y-2 text-xs text-muted-foreground">
                  <li>• Filter by role to see targeted openings</li>
                  <li>• Sort by salary to find high-paying roles</li>
                  <li>• Check remote options for flexibility</li>
                  <li>• Browse top companies hiring now</li>
                </ul>
              </HackerCard>

              {/* Featured Hiring Companies */}
              {analytics?.topHiringCompanies && analytics.topHiringCompanies.length > 0 && (
                <HackerCard className="p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <Star className="h-4 w-4 text-[#FF6600]" />
                    <h3 className="text-sm font-semibold">Top Hiring</h3>
                  </div>
                  <p className="text-xs text-muted-foreground mb-3">Companies with most openings</p>
                  <div className="space-y-2">
                    {analytics.topHiringCompanies.slice(0, 3).map((company) => (
                      <Link key={company.id} to={`/company/${company.slug}`} className="text-xs border-b border-border/50 pb-2 last:border-0 block hover:opacity-80 transition">
                        <p className="font-semibold text-[var(--w-accent-ink)] truncate hover:underline">{company.name}</p>
                        <p className="text-muted-foreground">
                          <span className="font-mono tabular-nums">{company.jobCount}</span> positions
                        </p>
                      </Link>
                    ))}
                  </div>
                </HackerCard>
              )}
            </motion.div>

            {/* Main Content */}
            <div className="px-4 sm:px-6">
              {/* Hero Section */}
              <motion.div
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <PageHeader
                  title="Startup Hiring Board"
                  subtitle="Discover live job openings and filter hiring startups across our database"
                  actions={
                    <Link
                      to="/hiring/analytics"
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-border text-sm font-medium text-foreground hover:bg-muted transition-colors"
                    >
                      <BarChart3 className="h-4 w-4 text-[#FF6600]" />
                      View Market Analytics
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  }
                />
              </motion.div>

          {/* Stats Cards */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4"
          >
            {[
              {
                icon: Briefcase,
                label: 'Total jobs',
                value: paginatedData.total.toLocaleString(),
              },
              {
                icon: Building2,
                label: 'Companies hiring',
                value: (stats.hiringCompanies || 0).toLocaleString(),
              },
              {
                icon: TrendingUp,
                label: 'Average salary',
                value: stats.avgSalary ? `$${(stats.avgSalary / 1000).toFixed(0)}K` : 'N/A',
              },
              {
                icon: Zap,
                label: 'New this week',
                value: (stats.newJobsThisWeek || 0).toLocaleString(),
              },
            ].map((stat, i) => {
              const Icon = stat.icon;
              return (
                <motion.div key={i} whileHover={{ y: -4 }} transition={{ duration: 0.3 }}>
                  <HackerCard className="p-3 sm:p-4">
                    <div className="flex items-center gap-2 sm:gap-3">
                      <Icon className="h-5 w-5 sm:h-6 sm:w-6 text-[#FF6600] flex-shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">{stat.label}</p>
                        <p className="text-lg sm:text-xl font-bold font-mono tabular-nums truncate">{stat.value}</p>
                      </div>
                    </div>
                  </HackerCard>
                </motion.div>
              );
            })}
          </motion.div>

          {/* Filters + Sort */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="mb-6"
          >
            <Card className="rounded-xl border border-border bg-card">
              <CardContent className="pt-6">
                <JobFilters
                  filters={filters}
                  onFiltersChange={handleFilterChange}
                  stats={{
                    roles: stats.topRoles || [],
                    batches: stats.topBatches || [],
                    locations: stats.topLocations || [],
                  }}
                />

                {/* Sort */}
                <div className="mt-4 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 border-t border-border pt-4">
                  <div className="flex flex-wrap gap-2">
                    {[
                      { value: 'recent' as const, label: 'Most Recent' },
                      { value: 'salary_high' as const, label: 'Highest Salary' },
                      { value: 'salary_low' as const, label: 'Lowest Salary' },
                    ].map((option) => (
                      <button
                        key={option.value}
                        onClick={() => handleSortChange(option.value)}
                        className={`px-3 py-1.5 rounded-md border transition-colors text-xs sm:text-sm font-medium whitespace-nowrap ${
                          sortBy === option.value
                            ? 'bg-[#FF6600]/10 border-[#FF6600] text-[var(--w-accent-ink)]'
                            : 'border-border text-muted-foreground hover:bg-muted hover:text-foreground'
                        }`}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                  <span className="text-xs sm:text-sm text-muted-foreground">
                    <span className="font-mono tabular-nums">{paginatedData.total.toLocaleString()}</span> jobs found
                  </span>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Jobs Grid */}
          {isLoading ? (
            <div className="text-center py-12">
              <div className="inline-block animate-spin">
                <Zap className="h-6 w-6 text-[#FF6600]" />
              </div>
              <p className="mt-2 text-muted-foreground">Loading jobs…</p>
            </div>
          ) : error ? (
            <div className="text-center py-12 text-red-500">
              <p>Failed to load jobs. Please try again.</p>
            </div>
          ) : paginatedData.jobs.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-muted-foreground">No jobs match your filters. Try adjusting them!</p>
            </div>
          ) : (
            <>
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="mb-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
              >
                {paginatedData.jobs.map((job: JobWithCompany, index: number) => (
                  <JobCard key={job.id} job={job} index={index} />
                ))}
              </motion.div>

              {/* Pagination */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.4 }}
                className="mt-8 flex justify-center gap-2 flex-wrap"
              >
                <button
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={!paginatedData.has_prev}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-border disabled:opacity-50 disabled:cursor-not-allowed hover:bg-muted transition-colors text-sm font-medium"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </button>

                <span className="flex items-center px-4 py-2 text-sm text-muted-foreground">
                  Page <span className="font-mono tabular-nums mx-1">{paginatedData.page}</span> of{' '}
                  <span className="font-mono tabular-nums ml-1">{paginatedData.total_pages}</span>
                </span>

                <button
                  onClick={() => setCurrentPage(p => Math.min(paginatedData.total_pages, p + 1))}
                  disabled={!paginatedData.has_next}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-border disabled:opacity-50 disabled:cursor-not-allowed hover:bg-muted transition-colors text-sm font-medium"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </motion.div>
            </>
          )}
            </div>

            {/* Right Sidebar */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2 }}
              className="hidden lg:flex flex-col gap-4"
            >
              {/* Live Stats Card */}
              <HackerCard className="p-4 sticky top-20">
                <div className="flex items-center gap-2 mb-3">
                  <TrendingUp className="h-4 w-4 text-[#FF6600]" />
                  <h3 className="text-sm font-semibold">Live Stats</h3>
                </div>
                <div className="space-y-3 text-xs">
                  <div>
                    <p className="text-muted-foreground mb-1">Total jobs</p>
                    <p className="font-bold font-mono tabular-nums text-[var(--w-accent-ink)]">{paginatedData.total.toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground mb-1">Companies</p>
                    <p className="font-bold font-mono tabular-nums text-foreground">{stats.hiringCompanies || 0}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground mb-1">Average salary</p>
                    <p className="font-bold font-mono tabular-nums text-foreground">{stats.avgSalary ? `$${(stats.avgSalary / 1000).toFixed(0)}K` : 'N/A'}</p>
                  </div>
                </div>
              </HackerCard>

              {/* View Analytics CTA */}
              <HackerCard className="p-4">
                <h3 className="text-sm font-semibold mb-3">Market Insights</h3>
                <Link
                  to="/hiring/analytics"
                  className="inline-flex items-center gap-2 w-full justify-center px-3 py-2 rounded-md bg-[#ff6600] text-black font-semibold text-xs hover:bg-[#ff8030] transition-colors mb-3"
                >
                  View Analytics
                  <ArrowRight className="h-3 w-3" />
                </Link>
                <p className="text-xs text-muted-foreground text-center">
                  Explore salary trends and market data
                </p>
              </HackerCard>
            </motion.div>
          </div>
        </div>
      </div>
    </>
  );
}
