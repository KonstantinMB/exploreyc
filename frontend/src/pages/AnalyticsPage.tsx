import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { AdvancedAnalytics } from '../components/AdvancedAnalytics';
import { useApp } from '../contexts/AppContext';
import { TrendingUp, Building2, Globe2, Calendar, ArrowRight, Sparkles, Briefcase, Target } from 'lucide-react';
import { HackerCard } from '../components/ui/hacker-card';
import { PageHeader, SectionHeader } from '../components/ui/PageHeader';

const container = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.06, delayChildren: 0.1 },
  },
};

const item = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0 },
};

export function AnalyticsPage() {
  const { stats } = useApp();

  const activeCompanies = stats?.by_status?.['Active'] || 0;
  const totalBatches = stats?.by_batch ? Object.keys(stats.by_batch).length : 0;
  const totalCountries = stats?.by_country ? Object.keys(stats.by_country).length : 0;
  const totalIndustries = stats?.by_industry ? Object.keys(stats.by_industry).length : 0;

  return (
    <div className="min-h-screen bg-background font-sans">
      <div className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-[200px_1fr_200px] gap-6 lg:gap-8 max-w-7xl mx-auto">
          {/* Left Sidebar */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
            className="hidden lg:flex flex-col gap-4"
          >
            {/* Company Insights Card */}
            <HackerCard className="p-4 sticky top-20">
              <div className="flex items-center gap-2 mb-3">
                <Target className="h-4 w-4 text-[#FF6600]" />
                <h3 className="text-sm font-semibold">Company Insights</h3>
              </div>
              <ul className="space-y-2 text-xs text-muted-foreground">
                <li>• {(stats?.total_all_companies ?? stats?.total_companies ?? 0).toLocaleString()} startups indexed</li>
                <li>• {Object.keys(stats?.by_source ?? {}).length || 'Multiple'} accelerator &amp; VC sources</li>
                <li>• {totalBatches} YC batches</li>
                <li>• {totalCountries}+ country hubs &amp; {totalIndustries}+ sectors</li>
              </ul>
            </HackerCard>

            {/* Explore Hiring Card */}
            <HackerCard className="p-4">
              <h3 className="text-sm font-semibold mb-3">Explore Hiring</h3>
              <Link
                to="/hiring/analytics"
                className="inline-flex items-center gap-2 w-full justify-center px-3 py-2 rounded-md bg-[#ff6600] text-black font-semibold text-xs hover:bg-[#ff8030] transition-colors mb-3"
              >
                Hiring Analytics
                <ArrowRight className="h-3 w-3" />
              </Link>
              <p className="text-xs text-muted-foreground text-center">
                Discover 1,000+ jobs and salary insights
              </p>
            </HackerCard>
          </motion.div>

          {/* Main Content */}
          <div>
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <PageHeader
                title="Startup Database Analytics"
                subtitle="Insights and trends across Y Combinator, a16z, Speedrun, Antler, 20VC, Product Hunt, and Hacker News"
              />
            </motion.div>

            {/* Quick Stats Grid */}
            <motion.div
              variants={container}
              initial="hidden"
              animate="show"
              className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8"
            >
              <motion.div variants={item}>
                <HackerCard className="p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <TrendingUp className="h-4 w-4 text-emerald-500" />
                    <span className="text-xs text-muted-foreground">Active companies</span>
                  </div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                    {activeCompanies.toLocaleString()}
                  </div>
                </HackerCard>
              </motion.div>

              <motion.div variants={item}>
                <HackerCard className="p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Building2 className="h-4 w-4 text-[#FF6600]" />
                    <span className="text-xs text-muted-foreground">Industries</span>
                  </div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-[var(--w-accent-ink)]">
                    {totalIndustries}
                  </div>
                </HackerCard>
              </motion.div>

              <motion.div variants={item}>
                <HackerCard className="p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Globe2 className="h-4 w-4 text-[#FF6600]" />
                    <span className="text-xs text-muted-foreground">Countries</span>
                  </div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-foreground">
                    {totalCountries}
                  </div>
                </HackerCard>
              </motion.div>

              <motion.div variants={item}>
                <HackerCard className="p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Calendar className="h-4 w-4 text-[#FF6600]" />
                    <span className="text-xs text-muted-foreground">Batches</span>
                  </div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-foreground">
                    {totalBatches}
                  </div>
                </HackerCard>
              </motion.div>
            </motion.div>

            {/* Banners Grid */}
            <motion.div
              className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8"
              initial="hidden"
              animate="show"
              variants={container}
            >
              {/* All Batches Banner */}
              <motion.div variants={item}>
                <Link to="/analytics/batches" className="group block h-full">
                  <HackerCard className="p-6 h-full">
                    <div className="flex flex-col gap-4 h-full">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-semibold text-foreground">All Batches Analytics</h3>
                            <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs font-medium border border-emerald-500/25">
                              New
                            </span>
                          </div>
                          <p className="text-sm text-muted-foreground">
                            Comprehensive trends and insights across all <span className="font-mono tabular-nums">{totalBatches}</span> YC batches
                          </p>
                        </div>
                        <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-[var(--w-accent-ink)] group-hover:translate-x-1 transition-all flex-shrink-0" />
                      </div>
                      <div className="w-10 h-10 rounded-lg bg-[#FF6600] flex items-center justify-center flex-shrink-0 self-start">
                        <Sparkles className="w-5 h-5 text-black" />
                      </div>
                    </div>
                  </HackerCard>
                </Link>
              </motion.div>

              {/* Hiring Board Analytics Banner */}
              <motion.div variants={item}>
                <Link to="/hiring/analytics" className="group block h-full">
                  <HackerCard className="p-6 h-full">
                    <div className="flex flex-col gap-4 h-full">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-semibold text-foreground">Hiring Board Analytics</h3>
                            <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs font-medium border border-emerald-500/25">
                              Live
                            </span>
                          </div>
                          <p className="text-sm text-muted-foreground">
                            Salary insights, hiring trends, and job market intelligence from startups hiring across our database
                          </p>
                        </div>
                        <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-[var(--w-accent-ink)] group-hover:translate-x-1 transition-all flex-shrink-0" />
                      </div>
                      <div className="w-10 h-10 rounded-lg bg-[#FF6600] flex items-center justify-center flex-shrink-0 self-start">
                        <Briefcase className="w-5 h-5 text-black" />
                      </div>
                    </div>
                  </HackerCard>
                </Link>
              </motion.div>
            </motion.div>

            {/* Charts Section Header */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
            >
              <SectionHeader title="Detailed Analytics" />
            </motion.div>

            {stats && <AdvancedAnalytics stats={stats} />}

            {/* Footer note */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.8 }}
              className="mt-8 rounded-xl border border-border px-4 py-3 bg-card"
            >
              <div className="text-xs text-muted-foreground">
                Data updated continuously across all indexed accelerator &amp; VC directories
              </div>
            </motion.div>
          </div>

          {/* Right Sidebar */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3 }}
            className="hidden lg:flex flex-col gap-4"
          >
            {/* Hiring Stats Card */}
            <HackerCard className="p-4 sticky top-20">
              <div className="flex items-center gap-2 mb-3">
                <Briefcase className="h-4 w-4 text-[#FF6600]" />
                <h3 className="text-sm font-semibold">Hiring Stats</h3>
              </div>
              <div className="space-y-3 text-xs">
                <div>
                  <p className="text-muted-foreground mb-1">Total jobs</p>
                  <p className="font-bold font-mono tabular-nums text-[var(--w-accent-ink)]">1,069</p>
                </div>
                <div>
                  <p className="text-muted-foreground mb-1">Companies hiring</p>
                  <p className="font-bold font-mono tabular-nums text-foreground">606</p>
                </div>
                <div>
                  <p className="text-muted-foreground mb-1">Average salary</p>
                  <p className="font-bold font-mono tabular-nums text-foreground">$223K</p>
                </div>
              </div>
            </HackerCard>

            {/* Featured Section Card */}
            <HackerCard className="p-4">
              <h3 className="text-sm font-semibold mb-3">Featured</h3>
              <Link
                to="/analytics/batches"
                className="inline-flex items-center gap-2 w-full justify-center px-3 py-2 rounded-md border border-border text-xs font-medium hover:bg-muted transition-colors"
              >
                All Batches
                <ArrowRight className="h-3 w-3" />
              </Link>
              <p className="text-xs text-muted-foreground mt-3 text-center">
                Explore 48 YC batches in detail
              </p>
            </HackerCard>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
