import { motion } from 'framer-motion';
import { Helmet } from 'react-helmet-async';
import { useQuery } from '@tanstack/react-query';
import { Briefcase, Building2, Globe, DollarSign, Loader2, ArrowLeft, TrendingUp, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  BarChart, Bar, PieChart, Pie, Cell, ResponsiveContainer, XAxis, YAxis,
  CartesianGrid, Tooltip
} from 'recharts';
import { HackerCard } from '../components/ui/hacker-card';
import { PageHeader, SectionHeader } from '../components/ui/PageHeader';
import type { HiringAnalytics } from '../types/hiring-analytics';

const COLORS = ['#FF6600', '#FB923C', '#10b981', '#F59E0B', '#64748B', '#94A3B8', '#CBD5E1', '#475569'];

const CHART_TOOLTIP_STYLE = {
  backgroundColor: 'hsl(var(--card))',
  border: '1px solid hsl(var(--border))',
  borderRadius: '8px',
  color: 'hsl(var(--foreground))',
};

export function HiringAnalyticsPage() {
  const { data: analytics, isLoading, error } = useQuery({
    queryKey: ['hiring-analytics'],
    queryFn: async () => {
      const response = await fetch('/api/hiring/analytics');
      if (!response.ok) throw new Error('Failed to fetch analytics');
      return response.json() as Promise<HiringAnalytics>;
    },
    staleTime: 1000 * 60 * 60, // 1 hour
  });

  const container = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.1, delayChildren: 0.2 }
    }
  };

  const item = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0 }
  };

  if (error) {
    return (
      <div className="min-h-screen bg-background font-sans flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-semibold mb-4">Error Loading Analytics</h2>
          <p className="text-muted-foreground mb-6">Failed to load hiring analytics data</p>
          <Link to="/hiring" className="text-[var(--w-accent-ink)] hover:underline">
            ← Back to Hiring Board
          </Link>
        </div>
      </div>
    );
  }

  if (isLoading || !analytics) {
    return (
      <div className="min-h-screen bg-background font-sans flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-10 w-10 text-[#FF6600] mx-auto mb-4 animate-spin" />
          <p className="text-sm text-muted-foreground">Loading analytics…</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <Helmet>
        <title>Startup Hiring Analytics - Salary Trends &amp; Job Market Insights | ExploreYC</title>
        <meta name="description" content="Real-time hiring analytics across 1,000+ jobs at venture-backed startups. Explore salary ranges, top roles, and market trends." />
        <meta property="og:title" content="Startup Hiring Analytics" />
        <meta property="og:description" content="Market intelligence on startup hiring" />
      </Helmet>

      <div className="min-h-screen bg-background font-sans">
        <div className="px-4 py-6 sm:px-4 lg:px-8">
          <div className="max-w-6xl mx-auto">
          {/* Main Content */}
          <div>
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <Link to="/hiring" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-[var(--w-accent-ink)] mb-6 transition-colors">
              <ArrowLeft className="h-4 w-4" />
              Back to Hiring Board
            </Link>
            <PageHeader
              title="Startup Hiring Market Intelligence"
              subtitle={
                <>
                  Real-time insights from{' '}
                  <span className="font-mono tabular-nums">{analytics.totalJobs.toLocaleString()}</span> jobs across{' '}
                  <span className="font-mono tabular-nums">{analytics.totalCompanies}</span> hiring startups
                </>
              }
            />
          </motion.div>

          {/* Navigation to Company Analytics */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mb-8"
          >
            <Link to="/analytics" className="group block">
              <HackerCard className="p-6">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-lg bg-[#FF6600] flex items-center justify-center flex-shrink-0">
                    <TrendingUp className="w-6 h-6 text-black" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-semibold text-foreground">Startup Database Analytics</h3>
                      <span className="px-2 py-0.5 rounded-md bg-[#FF6600]/10 text-[var(--w-accent-ink)] text-xs font-medium border border-[#FF6600]/25">
                        Insights
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Explore funding trends, company demographics, and sector distribution across the startup database
                    </p>
                  </div>
                  <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-[var(--w-accent-ink)] group-hover:translate-x-1 transition-all" />
                </div>
              </HackerCard>
            </Link>
          </motion.div>

          {/* Quick Stats */}
          <motion.div
            variants={container}
            initial="hidden"
            animate="show"
            className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-4"
          >
            {([
              { icon: DollarSign, label: 'Average salary', value: analytics.avgSalary ? `$${(analytics.avgSalary / 1000).toFixed(0)}K` : 'N/A' },
              { icon: Briefcase, label: 'Total jobs', value: analytics.totalJobs.toLocaleString() },
              { icon: Globe, label: 'Remote roles', value: `${analytics.remoteStats.remotePercentage}%` },
              { icon: Building2, label: 'Companies', value: analytics.totalCompanies.toLocaleString() },
            ] as const).map((stat, i) => {
              const Icon = stat.icon;
              return (
                <motion.div key={i} variants={item} whileHover={{ y: -4 }}>
                  <HackerCard className="p-4">
                    <div className="flex items-center gap-3">
                      <Icon className="h-6 w-6 text-[#FF6600]" />
                      <div>
                        <p className="text-xs text-muted-foreground">{stat.label}</p>
                        <p className="text-2xl font-bold font-mono tabular-nums">{stat.value}</p>
                      </div>
                    </div>
                  </HackerCard>
                </motion.div>
              );
            })}
          </motion.div>

          {/* Salary Insights Section */}
          <motion.section variants={item} className="mb-8">
            <SectionHeader title="Salary Insights" />
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Salary by Role */}
              <HackerCard className="p-6">
                <h3 className="mb-4 text-base font-semibold">Average Salary by Role</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={analytics.salaryByRole}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="role" stroke="hsl(var(--muted-foreground))" style={{ fontSize: '12px' }} angle={-45} textAnchor="end" height={80} />
                    <YAxis stroke="hsl(var(--muted-foreground))" />
                    <Tooltip
                      formatter={(value) => `$${(Number(value ?? 0) / 1000).toFixed(0)}K`}
                      contentStyle={CHART_TOOLTIP_STYLE}
                      itemStyle={{ color: 'hsl(var(--foreground))' }}
                      labelStyle={{ color: 'hsl(var(--foreground))' }}
                    />
                    <Bar dataKey="avg" fill="#FF6600" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </HackerCard>

              {/* Salary Distribution by Role */}
              <HackerCard className="p-6">
                <h3 className="mb-4 text-base font-semibold">Top Roles (Job Count)</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={analytics.roleDistribution.slice(0, 8)} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis type="number" stroke="hsl(var(--muted-foreground))" />
                    <YAxis dataKey="role" type="category" stroke="hsl(var(--muted-foreground))" style={{ fontSize: '12px' }} width={100} />
                    <Tooltip
                      contentStyle={CHART_TOOLTIP_STYLE}
                      itemStyle={{ color: 'hsl(var(--foreground))' }}
                      labelStyle={{ color: 'hsl(var(--foreground))' }}
                    />
                    <Bar dataKey="count" fill="#10b981" radius={[0, 8, 8, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </HackerCard>
            </div>
          </motion.section>

          {/* Highest Paying Insights */}
          <motion.section variants={item} className="mb-8">
            <SectionHeader title="Highest Paying Opportunities" />
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Highest Paying Roles */}
              <HackerCard className="p-6">
                <h3 className="mb-4 text-base font-semibold">Top Paying Roles</h3>
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {analytics.highestPayingRoles?.slice(0, 8).map((role, i: number) => (
                    <Link key={i} to={`/hiring?role=${encodeURIComponent(role.role)}`} className="flex items-center justify-between py-2 border-b border-border/50 last:border-0 hover:bg-muted/30 px-2 -mx-2 rounded-md transition">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-[var(--w-accent-ink)] hover:underline">{role.role}</p>
                        <p className="text-xs text-muted-foreground">
                          <span className="font-mono tabular-nums">{role.jobCount}</span> positions
                        </p>
                      </div>
                      <div className="text-right flex-shrink-0 ml-2">
                        <p className="font-mono tabular-nums font-bold text-lg">${(role.avgSalary / 1000).toFixed(0)}K</p>
                        <p className="text-xs font-mono tabular-nums text-muted-foreground">${(role.minSalary / 1000).toFixed(0)}K - ${(role.maxSalary / 1000).toFixed(0)}K</p>
                      </div>
                    </Link>
                  ))}
                </div>
              </HackerCard>

              {/* Top Paying Companies */}
              <HackerCard className="p-6">
                <h3 className="mb-4 text-base font-semibold">Top Paying Companies</h3>
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {analytics.topPayingCompanies?.slice(0, 8).map((company) => (
                    <Link key={company.id} to={`/company/${company.slug}`} className="flex items-center justify-between py-2 border-b border-border/50 last:border-0 hover:bg-muted/30 px-2 -mx-2 rounded-md transition">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold truncate hover:text-[var(--w-accent-ink)]">{company.name}</p>
                        <p className="text-xs text-muted-foreground">
                          <span className="font-mono tabular-nums">{company.jobCount}</span> positions
                        </p>
                      </div>
                      <div className="text-right flex-shrink-0 ml-2">
                        <p className="font-mono tabular-nums font-bold text-lg text-[var(--w-accent-ink)]">${(company.avgSalary / 1000).toFixed(0)}K</p>
                        <p className="text-xs font-mono text-muted-foreground">{company.batch}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              </HackerCard>
            </div>
          </motion.section>

          {/* Job Market Overview */}
          <motion.section variants={item} className="mb-8">
            <SectionHeader title="Job Market Overview" />
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {/* Role Distribution */}
              <HackerCard className="p-6">
                <h3 className="mb-4 text-base font-semibold">Role Distribution</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={analytics.roleDistribution.slice(0, 6)}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={(entry: { payload?: { role?: string; percentage?: number }; role?: string; percentage?: number }) => {
                        const role = entry.role ?? entry.payload?.role ?? '';
                        const percentage = entry.percentage ?? entry.payload?.percentage ?? 0;
                        return `${role}: ${percentage}%`;
                      }}
                      outerRadius={80}
                      fill="#FF6600"
                      dataKey="count"
                    >
                      {COLORS.map((color, index) => (
                        <Cell key={`cell-${index}`} fill={color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => `${value ?? 0} jobs`}
                      contentStyle={CHART_TOOLTIP_STYLE}
                      itemStyle={{ color: 'hsl(var(--foreground))' }}
                      labelStyle={{ color: 'hsl(var(--foreground))' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </HackerCard>

              {/* Remote vs Onsite */}
              <HackerCard className="p-6">
                <h3 className="mb-4 text-base font-semibold">Remote vs On-site</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={[
                        { name: 'Remote', value: analytics.remoteStats.remote },
                        { name: 'On-site', value: analytics.remoteStats.onsite },
                      ]}
                      cx="50%"
                      cy="50%"
                      outerRadius={80}
                      fill="#FF6600"
                      dataKey="value"
                      label={({ name, percent }: { name?: string; percent?: number }) => `${name ?? ''}: ${((percent || 0) * 100).toFixed(0)}%`}
                    >
                      <Cell fill="#10b981" />
                      <Cell fill="#FF6600" />
                    </Pie>
                    <Tooltip
                      contentStyle={CHART_TOOLTIP_STYLE}
                      itemStyle={{ color: 'hsl(var(--foreground))' }}
                      labelStyle={{ color: 'hsl(var(--foreground))' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </HackerCard>

              {/* Job Type Distribution */}
              <HackerCard className="p-6">
                <h3 className="mb-4 text-base font-semibold">Job Type Distribution</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={analytics.jobTypeBreakdown}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="type" stroke="hsl(var(--muted-foreground))" style={{ fontSize: '12px' }} />
                    <YAxis stroke="hsl(var(--muted-foreground))" />
                    <Tooltip
                      contentStyle={CHART_TOOLTIP_STYLE}
                      itemStyle={{ color: 'hsl(var(--foreground))' }}
                      labelStyle={{ color: 'hsl(var(--foreground))' }}
                    />
                    <Bar dataKey="count" fill="#FF6600" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </HackerCard>
            </div>
          </motion.section>

          {/* Top Batches & Companies */}
          <motion.section variants={item} className="mb-8">
            <SectionHeader title="Hiring Activity by Batch" />
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Top Batches */}
              <HackerCard className="p-6">
                <h3 className="mb-4 text-base font-semibold">Top 10 Batches by Jobs</h3>
                <div className="space-y-3">
                  {analytics.topBatches.map((batch, i) => (
                    <div key={batch.batch} className="flex items-center justify-between">
                      <span className="font-mono text-sm">{batch.batch}</span>
                      <div className="flex items-center gap-2 flex-1 ml-4">
                        <div className="h-2 bg-muted flex-1 rounded-full overflow-hidden">
                          <motion.div
                            className="h-full bg-[#FF6600] rounded-full"
                            initial={{ width: 0 }}
                            animate={{ width: `${(batch.count / analytics.totalJobs) * 100}%` }}
                            transition={{ duration: 0.8, delay: i * 0.05 }}
                          />
                        </div>
                        <span className="text-xs text-muted-foreground font-mono tabular-nums w-12 text-right">{batch.count}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </HackerCard>

              {/* Top Hiring Companies */}
              <HackerCard className="p-6">
                <h3 className="mb-4 text-base font-semibold">Top 10 Hiring Companies</h3>
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {analytics.topHiringCompanies.map((company) => (
                    <Link key={company.id} to={`/company/${company.slug}`} className="flex items-center justify-between py-2 border-b border-border/50 last:border-0 hover:bg-muted/30 px-2 -mx-2 rounded-md transition">
                      <div className="flex items-center gap-3 min-w-0">
                        {company.small_logo_url && (
                          <img
                            src={company.small_logo_url}
                            alt={company.name}
                            className="h-6 w-6 object-contain rounded"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate hover:text-[var(--w-accent-ink)]">{company.name}</p>
                          <p className="text-xs font-mono text-muted-foreground">{company.batch}</p>
                        </div>
                      </div>
                      <span className="font-mono tabular-nums font-bold text-[var(--w-accent-ink)] ml-2 flex-shrink-0">{company.jobCount}</span>
                    </Link>
                  ))}
                </div>
              </HackerCard>
            </div>
          </motion.section>

          {/* Geographic Insights */}
          <motion.section variants={item} className="mb-8">
            <SectionHeader title="Geographic Insights" />
            <HackerCard className="p-6">
              <h3 className="mb-4 text-base font-semibold">Top 15 Hiring Locations</h3>
              <ResponsiveContainer width="100%" height={400}>
                <BarChart data={analytics.locationBreakdown} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis type="number" stroke="hsl(var(--muted-foreground))" />
                  <YAxis dataKey="location" type="category" stroke="hsl(var(--muted-foreground))" width={120} style={{ fontSize: '11px' }} />
                  <Tooltip
                    contentStyle={CHART_TOOLTIP_STYLE}
                    itemStyle={{ color: 'hsl(var(--foreground))' }}
                    labelStyle={{ color: 'hsl(var(--foreground))' }}
                    formatter={(value) => `${value ?? 0} jobs`}
                  />
                  <Bar dataKey="count" fill="#FF6600" radius={[0, 8, 8, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </HackerCard>
          </motion.section>

          {/* Early Stage Stats */}
          <motion.section variants={item} className="mb-8">
            <SectionHeader title="Early Stage Hiring" />
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {[
                { label: 'Early-stage companies', value: analytics.earlyStageStats.earlyStageCompanies, total: `${analytics.earlyStageStats.earlyStagePercentage}%` },
                { label: 'Early-stage jobs', value: analytics.earlyStageStats.earlyStageJobs, total: `of ${analytics.totalJobs}` },
                { label: 'Growth-stage jobs', value: analytics.earlyStageStats.growthStageJobs, total: `of ${analytics.totalJobs}` },
              ].map((stat) => (
                <motion.div key={stat.label} variants={item} whileHover={{ y: -4 }}>
                  <HackerCard className="p-6">
                    <p className="text-xs text-muted-foreground mb-2">{stat.label}</p>
                    <p className="text-3xl font-bold font-mono tabular-nums text-[var(--w-accent-ink)] mb-1">{stat.value}</p>
                    <p className="text-xs text-muted-foreground font-mono tabular-nums">{stat.total}</p>
                  </HackerCard>
                </motion.div>
              ))}
            </div>
          </motion.section>

          {/* Footer */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
            className="text-center py-8 text-xs text-muted-foreground border-t border-border"
          >
            <p>
              Last updated:{' '}
              <span className="font-mono tabular-nums">{new Date(analytics.lastUpdated).toLocaleString()}</span>
            </p>
            <p className="mt-2">
              Data includes{' '}
              <span className="font-mono tabular-nums">{analytics.jobsWithSalaryPercentage}%</span> of jobs with salary information
            </p>
          </motion.div>
          </div>
        </div>
        </div>
      </div>
    </>
  );
}
