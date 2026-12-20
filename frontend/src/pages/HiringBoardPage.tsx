import { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Helmet } from 'react-helmet-async';
import { useQuery } from '@tanstack/react-query';
import { Search, TrendingUp, Building2, Briefcase, Users, AlertTriangle } from 'lucide-react';
import { apiClient } from '../lib/api';
import { JobCard } from '../components/hiring/JobCard';
import { JobFilters } from '../components/hiring/JobFilters';
import { HackerCard } from '../components/ui/hacker-card';
import { PageHeader } from '../components/ui/PageHeader';
import { Input } from '../components/ui/input';
import { Button } from '../components/ui/button';
import type { Company, HiringFilters, Job, JobWithCompany } from '../types/hiring';

export function HiringBoardPage() {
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

  const [sortBy, setSortBy] = useState<'recent' | 'salary' | 'relevant'>('recent');

  // Fetch hiring board data
  const { data: hiringData, isLoading: isLoadingHiring, error: hiringError } = useQuery({
    queryKey: ['hiring-board'],
    queryFn: async () => {
      const response = await apiClient.getHiringBoard();
      return response.data;
    },
    staleTime: 1000 * 60 * 60, // 1 hour
  });

  // Fetch hiring stats
  const { data: hiringStats } = useQuery({
    queryKey: ['hiring-stats'],
    queryFn: async () => {
      const response = await apiClient.getHiringStats();
      return response.data;
    },
    staleTime: 1000 * 60 * 60, // 1 hour
  });

  // Process and filter jobs
  const filteredAndSortedJobs = useMemo(() => {
    if (!hiringData?.jobs || !hiringData?.companies) return [];

    const jobsWithCompany = (hiringData.jobs as Job[])
      .map((job) => {
        const company = (hiringData.companies as Company[]).find((c) => c.id === job.company_id);
        return company ? { ...job, company } : null;
      })
      .filter((j): j is JobWithCompany => j !== null);

    // Apply filters
    const filtered = jobsWithCompany.filter((job) => {
      // Role filter
      if (filters.roles.length > 0 && !filters.roles.includes(job.pretty_role)) {
        return false;
      }

      // Batch filter
      if (filters.batches.length > 0 && !filters.batches.includes(job.company.batch)) {
        return false;
      }

      // Location filter
      if (filters.locations.length > 0) {
        const jobLocations = job.locations.map(l => l.toLowerCase());
        const hasLocation = filters.locations.some(loc =>
          jobLocations.some(jl => jl.includes(loc.toLowerCase()))
        );
        if (!hasLocation && !(filters.remote === 'yes' && job.remote === 'yes')) {
          return false;
        }
      }

      // Job type filter
      if (filters.jobTypes.length > 0 && !filters.jobTypes.includes(job.job_type)) {
        return false;
      }

      // Remote filter
      if (filters.remote !== 'all' && job.remote !== filters.remote) {
        return false;
      }

      // Salary filter
      if (filters.salaryMin && job.salary_max && job.salary_max < filters.salaryMin) {
        return false;
      }
      if (filters.salaryMax && job.salary_min && job.salary_min > filters.salaryMax) {
        return false;
      }

      // Search query
      if (filters.searchQuery) {
        const query = filters.searchQuery.toLowerCase();
        return (
          job.title.toLowerCase().includes(query) ||
          job.company.name.toLowerCase().includes(query) ||
          job.pretty_role.toLowerCase().includes(query)
        );
      }

      return true;
    });

    // Sort
    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'salary': {
          const avgA = ((a.salary_min || 0) + (a.salary_max || 0)) / 2;
          const avgB = ((b.salary_min || 0) + (b.salary_max || 0)) / 2;
          return avgB - avgA;
        }
        case 'recent':
          return new Date(b.pretty_updated_at).getTime() - new Date(a.pretty_updated_at).getTime();
        case 'relevant':
        default:
          return 0;
      }
    });

    return filtered;
  }, [hiringData, filters, sortBy]);

  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
        delayChildren: 0.2,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 16 },
    show: { opacity: 1, y: 0 },
  };

  return (
    <>
      <Helmet>
        <title>Live YC Hiring Board - 1,425+ Jobs | ExploreYC</title>
        <meta
          name="description"
          content={`Browse ${filteredAndSortedJobs.length || '1,425+'} live job openings from Y Combinator companies. Filter by role, batch, location, salary. One-click apply.`}
        />
        <meta
          name="keywords"
          content="YC jobs, startup jobs, tech jobs, Y Combinator hiring, job board, hiring companies"
        />
      </Helmet>

      <div className="min-h-screen bg-background font-sans pb-24">
        <div className="container mx-auto px-4 py-8 md:py-12">
          {/* Hero Header */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8"
          >
            <PageHeader
              title="YC Hiring Board"
              subtitle={`${filteredAndSortedJobs.length || '1,425+'} live job openings from Y Combinator companies. Filter by role, batch, and location.`}
            />
          </motion.div>

          {/* Stats Grid */}
          {hiringStats && !isLoadingHiring && (
            <motion.div
              variants={containerVariants}
              initial="hidden"
              animate="show"
              className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10"
            >
              <motion.div variants={itemVariants} whileHover={{ y: -4 }}>
                <HackerCard className="p-4 cursor-default transition-all duration-300">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-[#FF6600]/10 rounded-lg">
                      <Briefcase className="h-5 w-5 text-[#FF6600]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs text-muted-foreground mb-1">
                        Open roles
                      </div>
                      <div className="text-2xl font-bold font-mono text-[var(--w-accent-ink)] tabular-nums">
                        {hiringStats.totalJobs || '1.4K+'}
                      </div>
                    </div>
                  </div>
                </HackerCard>
              </motion.div>

              <motion.div variants={itemVariants} whileHover={{ y: -4 }}>
                <HackerCard className="p-4 cursor-default transition-all duration-300">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-emerald-500/10 rounded-lg">
                      <Building2 className="h-5 w-5 text-emerald-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs text-muted-foreground mb-1">
                        Hiring companies
                      </div>
                      <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {hiringStats.hiringCompanies || '1.4K'}
                      </div>
                    </div>
                  </div>
                </HackerCard>
              </motion.div>

              <motion.div variants={itemVariants} whileHover={{ y: -4 }}>
                <HackerCard className="p-4 cursor-default transition-all duration-300">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-[#FF6600]/10 rounded-lg">
                      <TrendingUp className="h-5 w-5 text-[#FF6600]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs text-muted-foreground mb-1">
                        New this week
                      </div>
                      <div className="text-2xl font-bold font-mono text-foreground tabular-nums">
                        {hiringStats.newJobsThisWeek || '50+'}
                      </div>
                    </div>
                  </div>
                </HackerCard>
              </motion.div>

              <motion.div variants={itemVariants} whileHover={{ y: -4 }}>
                <HackerCard className="p-4 cursor-default transition-all duration-300">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-[#FF6600]/10 rounded-lg">
                      <Users className="h-5 w-5 text-[#FF6600]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs text-muted-foreground mb-1">
                        Average salary
                      </div>
                      <div className="text-2xl font-bold font-mono text-foreground tabular-nums">
                        ${hiringStats.avgSalary ? (hiringStats.avgSalary / 1000).toFixed(0) : '150'}K
                      </div>
                    </div>
                  </div>
                </HackerCard>
              </motion.div>
            </motion.div>
          )}

          {/* Search & Sort Bar */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="mb-8 flex flex-col sm:flex-row gap-4"
          >
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Search jobs, companies, roles..."
                value={filters.searchQuery}
                onChange={(e) => setFilters({ ...filters, searchQuery: e.target.value })}
                className="pl-10 rounded-md"
              />
            </div>

            <div className="flex gap-2">
              <Button
                variant={sortBy === 'recent' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSortBy('recent')}
                className={sortBy === 'recent' ? 'rounded-md bg-[#ff6600] text-black font-semibold hover:bg-[#ff8030]' : 'rounded-md'}
              >
                Recent
              </Button>
              <Button
                variant={sortBy === 'salary' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSortBy('salary')}
                className={sortBy === 'salary' ? 'rounded-md bg-[#ff6600] text-black font-semibold hover:bg-[#ff8030]' : 'rounded-md'}
              >
                Salary
              </Button>
            </div>
          </motion.div>

          {/* Main Content - Filters + Jobs Grid */}
          <div className="grid lg:grid-cols-4 gap-8">
            {/* Sidebar Filters - Desktop */}
            {hiringStats && (
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 }}
                className="hidden lg:block"
              >
                <HackerCard className="p-6 sticky top-24">
                  <JobFilters
                    filters={filters}
                    onFiltersChange={setFilters}
                    stats={{
                      roles: hiringStats.topRoles || [],
                      batches: hiringStats.topBatches || [],
                      locations: hiringStats.topLocations || [],
                    }}
                  />
                </HackerCard>
              </motion.div>
            )}

            {/* Jobs Grid */}
            <motion.div
              variants={containerVariants}
              initial="hidden"
              animate="show"
              className="lg:col-span-3"
            >
              {isLoadingHiring ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 md:gap-6">
                  {[...Array(6)].map((_, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.05 }}
                    >
                      <div className="h-64 bg-muted/40 rounded-xl border border-border animate-pulse" />
                    </motion.div>
                  ))}
                </div>
              ) : hiringError ? (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-center justify-center py-24"
                >
                  <div className="text-center text-muted-foreground max-w-md">
                    <div className="w-14 h-14 mx-auto bg-red-500/10 border border-red-500/25 rounded-xl flex items-center justify-center mb-4">
                      <AlertTriangle className="h-7 w-7 text-red-500" />
                    </div>
                    <div className="text-lg font-semibold text-foreground mb-2">Error loading jobs</div>
                    <div className="text-sm">
                      Failed to fetch hiring board data. Please check your connection and try again.
                    </div>
                  </div>
                </motion.div>
              ) : filteredAndSortedJobs.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-center justify-center py-24"
                >
                  <div className="text-center text-muted-foreground max-w-md">
                    <div className="w-14 h-14 mx-auto bg-[#FF6600]/10 border border-[#FF6600]/25 rounded-xl flex items-center justify-center mb-4">
                      <Search className="h-7 w-7 text-[#FF6600]" />
                    </div>
                    <div className="text-lg font-semibold text-foreground mb-2">No jobs found</div>
                    <div className="text-sm mb-6">
                      Try adjusting your filters or clearing your search
                    </div>
                    <Button
                      variant="outline"
                      onClick={() => setFilters({
                        roles: [],
                        batches: [],
                        locations: [],
                        jobTypes: [],
                        experienceLevels: [],
                        remote: 'all',
                        salaryMin: null,
                        salaryMax: null,
                        searchQuery: '',
                      })}
                      className="rounded-md border-border hover:bg-muted text-foreground"
                    >
                      Clear all filters
                    </Button>
                  </div>
                </motion.div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 md:gap-6">
                  {filteredAndSortedJobs.map((job, index) => (
                    <JobCard key={job.id} job={job} index={index} />
                  ))}
                </div>
              )}

              {/* Results count */}
              {filteredAndSortedJobs.length > 0 && (
                <div className="mt-8 text-center text-sm text-muted-foreground">
                  Showing <span className="font-mono tabular-nums">{filteredAndSortedJobs.length}</span> of{' '}
                  <span className="font-mono tabular-nums">{hiringData?.jobs.length || 0}</span> jobs
                </div>
              )}
            </motion.div>
          </div>
        </div>
      </div>
    </>
  );
}
