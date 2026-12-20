import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { useApp } from '../contexts/AppContext';
import { getSortedBatches, batchToShortFormat } from '../lib/batchUtils';
import { HackerCard } from '../components/ui/hacker-card';
import { PageHeader } from '../components/ui/PageHeader';
import { TrendingUp, Building2, Users, Calendar, Globe2, Briefcase, ArrowLeft, Loader2 } from 'lucide-react';
import { BatchIndustryChart } from '../components/BatchIndustryChart';
import { Link } from 'react-router-dom';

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

export function AllBatchesPage() {
  const { stats } = useApp();

  // Get all batches sorted chronologically
  const sortedBatches = useMemo(() => {
    return stats?.by_batch ? getSortedBatches(stats.by_batch) : [];
  }, [stats]);

  // Calculate batch statistics
  const batchStats = useMemo(() => {
    if (!sortedBatches.length) return null;

    const totalCompanies = sortedBatches.reduce((sum, b) => sum + b.count, 0);
    const avgBatchSize = Math.round(totalCompanies / sortedBatches.length);
    const largestBatch = sortedBatches.reduce((max, b) => b.count > max.count ? b : max, sortedBatches[0]);
    const smallestBatch = sortedBatches.reduce((min, b) => b.count < min.count ? b : min, sortedBatches[0]);

    // Calculate growth rate (comparing most recent vs oldest)
    const oldestBatch = sortedBatches[sortedBatches.length - 1];
    const newestBatch = sortedBatches[0];
    const growthRate = oldestBatch.count > 0
      ? ((newestBatch.count - oldestBatch.count) / oldestBatch.count * 100)
      : 0;

    return {
      totalBatches: sortedBatches.length,
      totalCompanies,
      avgBatchSize,
      largestBatch,
      smallestBatch,
      growthRate,
      oldestBatch,
      newestBatch,
    };
  }, [sortedBatches]);

  // Prepare data for batch size trend chart (reversed to show oldest to newest)
  const chartData = useMemo(() => {
    return [...sortedBatches].reverse();
  }, [sortedBatches]);

  // Calculate max value for chart scaling
  const maxBatchSize = Math.max(...sortedBatches.map(b => b.count));

  // Industry trends across batches
  const industryTrends = useMemo(() => {
    if (!stats?.by_industry) return [];
    return Object.entries(stats.by_industry)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 8)
      .map(([industry, count]) => ({ industry, count }));
  }, [stats]);

  const maxIndustryValue = Math.max(...industryTrends.map(i => i.count), 1);

  // Country trends across batches
  const countryTrends = useMemo(() => {
    if (!stats?.by_country) return [];
    return Object.entries(stats.by_country)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 8)
      .map(([country, count]) => ({ country, count }));
  }, [stats]);

  const maxCountryValue = Math.max(...countryTrends.map(c => c.count), 1);

  if (!batchStats) {
    return (
      <div className="min-h-screen bg-background font-sans flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#FF6600] mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">Loading batch analytics…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background font-sans">
      <div className="container mx-auto px-4 py-8">
        {/* Back Button */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="mb-6"
        >
          <Link
            to="/analytics"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-[var(--w-accent-ink)] transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Analytics</span>
          </Link>
        </motion.div>

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <PageHeader
            title="All Batches Analytics"
            subtitle="Comprehensive trends and insights across all YC batches"
          />
        </motion.div>

        {/* Key Metrics Grid */}
        <motion.div
          variants={container}
          initial="hidden"
          animate="show"
          className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8"
        >
          <motion.div variants={item}>
            <HackerCard className="p-4">
              <div className="flex items-center gap-2 mb-2">
                <Calendar className="h-4 w-4 text-[#FF6600]" />
                <span className="text-xs text-muted-foreground">Batches</span>
              </div>
              <div className="text-2xl md:text-3xl font-bold font-mono tabular-nums text-[var(--w-accent-ink)]">
                {batchStats.totalBatches}
              </div>
            </HackerCard>
          </motion.div>

          <motion.div variants={item}>
            <HackerCard className="p-4">
              <div className="flex items-center gap-2 mb-2">
                <Users className="h-4 w-4 text-[#FF6600]" />
                <span className="text-xs text-muted-foreground">Average size</span>
              </div>
              <div className="text-2xl md:text-3xl font-bold font-mono tabular-nums text-foreground">
                {batchStats.avgBatchSize}
              </div>
            </HackerCard>
          </motion.div>

          <motion.div variants={item}>
            <HackerCard className="p-4">
              <div className="flex items-center gap-2 mb-2">
                <TrendingUp className="h-4 w-4 text-emerald-500" />
                <span className="text-xs text-muted-foreground">Growth</span>
              </div>
              <div className="text-2xl md:text-3xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                {batchStats.growthRate > 0 ? '+' : ''}{batchStats.growthRate.toFixed(1)}%
              </div>
            </HackerCard>
          </motion.div>

          <motion.div variants={item}>
            <HackerCard className="p-4">
              <div className="flex items-center gap-2 mb-2">
                <Building2 className="h-4 w-4 text-[#FF6600]" />
                <span className="text-xs text-muted-foreground">Largest batch</span>
              </div>
              <div className="text-2xl md:text-3xl font-bold font-mono tabular-nums text-foreground">
                {batchStats.largestBatch.count}
              </div>
            </HackerCard>
          </motion.div>
        </motion.div>

        {/* Batch Size Evolution Chart */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="mb-8"
        >
          <HackerCard className="p-6">
            <div className="flex items-center gap-2 mb-4">
              <TrendingUp className="h-5 w-5 text-[#FF6600]" />
              <h3 className="font-semibold">Batch Size Evolution</h3>
              <span className="text-xs text-muted-foreground ml-auto">Oldest → newest</span>
            </div>

            <div className="w-full h-[280px] relative">
              {/* Custom SVG Bar Chart */}
              <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                {/* Grid lines */}
                {[0, 25, 50, 75, 100].map(y => (
                  <line
                    key={y}
                    x1="0"
                    y1={y}
                    x2="100"
                    y2={y}
                    stroke="currentColor"
                    strokeWidth="0.15"
                    opacity="0.1"
                    vectorEffect="non-scaling-stroke"
                  />
                ))}

                {/* Bars */}
                {chartData.map((batch, index) => {
                  const barWidth = 100 / chartData.length;
                  const barHeight = (batch.count / maxBatchSize) * 100;
                  const x = index * barWidth;
                  const y = 100 - barHeight;

                  return (
                    <g key={batch.name}>
                      <rect
                        x={x + barWidth * 0.1}
                        y={y}
                        width={barWidth * 0.8}
                        height={barHeight}
                        fill="#FF6600"
                        opacity="0.85"
                        className="hover:opacity-100 transition-opacity"
                      >
                        <title>{batch.name}: {batch.count} companies</title>
                      </rect>
                    </g>
                  );
                })}
              </svg>

              {/* X-axis labels */}
              <div className="absolute -bottom-6 left-0 right-0 flex justify-between px-2 text-xs text-muted-foreground font-mono tabular-nums">
                {chartData[0] && <span>{batchToShortFormat(chartData[0].name)}</span>}
                {chartData[Math.floor(chartData.length / 2)] && <span>{batchToShortFormat(chartData[Math.floor(chartData.length / 2)].name)}</span>}
                {chartData[chartData.length - 1] && <span>{batchToShortFormat(chartData[chartData.length - 1].name)}</span>}
              </div>
            </div>

            <div className="mt-8 pt-4 border-t border-border flex items-center gap-2 text-xs text-muted-foreground">
              Range:{' '}
              <span className="font-mono tabular-nums text-foreground">
                {batchStats.smallestBatch.count} – {batchStats.largestBatch.count}
              </span>{' '}
              companies per batch
            </div>
          </HackerCard>
        </motion.div>

        {/* Industry Mix by Batch */}
        {stats?.by_batch_industry && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
            className="mb-8"
          >
            <BatchIndustryChart
              byBatch={stats.by_batch}
              byBatchIndustry={stats.by_batch_industry}
            />
          </motion.div>
        )}

        {/* Two Column Layout for Industry and Country Trends */}
        <div className="grid md:grid-cols-2 gap-6 mb-8">
          {/* Top Industries */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3 }}
          >
            <HackerCard className="p-6 h-full">
              <div className="flex items-center gap-2 mb-4">
                <Briefcase className="h-5 w-5 text-[#FF6600]" />
                <h3 className="font-semibold">Top Industries</h3>
              </div>

              <div className="space-y-3">
                {industryTrends.map((item, index) => {
                  const percentage = (item.count / maxIndustryValue) * 100;
                  return (
                    <div key={item.industry}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm truncate flex-1 pr-2">
                          <span className="text-muted-foreground text-xs font-mono tabular-nums mr-1">{index + 1}.</span>
                          {item.industry}
                        </span>
                        <span className="text-xs text-muted-foreground font-mono tabular-nums">
                          {item.count.toLocaleString()}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                        <motion.div
                          className="h-full rounded-full bg-[#FF6600]"
                          initial={{ width: 0 }}
                          animate={{ width: `${percentage}%` }}
                          transition={{ duration: 0.8, delay: 0.3 + index * 0.05 }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </HackerCard>
          </motion.div>

          {/* Top Countries */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3 }}
          >
            <HackerCard className="p-6 h-full">
              <div className="flex items-center gap-2 mb-4">
                <Globe2 className="h-5 w-5 text-[#FF6600]" />
                <h3 className="font-semibold">Top Countries</h3>
              </div>

              <div className="space-y-3">
                {countryTrends.map((item, index) => {
                  const percentage = (item.count / maxCountryValue) * 100;
                  return (
                    <div key={item.country}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm truncate flex-1 pr-2">
                          <span className="text-muted-foreground text-xs font-mono tabular-nums mr-1">{index + 1}.</span>
                          {item.country}
                        </span>
                        <span className="text-xs text-muted-foreground font-mono tabular-nums">
                          {item.count.toLocaleString()}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                        <motion.div
                          className="h-full rounded-full bg-[#FF6600]"
                          initial={{ width: 0 }}
                          animate={{ width: `${percentage}%` }}
                          transition={{ duration: 0.8, delay: 0.3 + index * 0.05 }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </HackerCard>
          </motion.div>
        </div>

        {/* All Batches Table */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          <HackerCard className="p-6">
            <div className="flex items-center gap-2 mb-4">
              <Calendar className="h-5 w-5 text-[#FF6600]" />
              <h3 className="font-semibold">Complete Batch History</h3>
              <span className="text-xs text-muted-foreground font-mono tabular-nums ml-auto">
                {batchStats.totalBatches} batches
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-3 px-2 text-xs font-medium text-muted-foreground">#</th>
                    <th className="text-left py-3 px-2 text-xs font-medium text-muted-foreground">Batch</th>
                    <th className="text-left py-3 px-2 text-xs font-medium text-muted-foreground">Code</th>
                    <th className="text-right py-3 px-2 text-xs font-medium text-muted-foreground">Companies</th>
                    <th className="text-right py-3 px-2 text-xs font-medium text-muted-foreground">Share</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedBatches.map((batch, index) => {
                    const percentage = ((batch.count / batchStats.totalCompanies) * 100).toFixed(1);
                    const isLargest = batch.name === batchStats.largestBatch.name;
                    const isNewest = index === 0;

                    return (
                      <tr
                        key={batch.name}
                        className={`border-b border-border/50 hover:bg-muted/30 transition-colors ${
                          isLargest || isNewest ? 'bg-[#FF6600]/5' : ''
                        }`}
                      >
                        <td className="py-3 px-2 text-muted-foreground font-mono tabular-nums">
                          {index + 1}
                        </td>
                        <td className="py-3 px-2 font-medium">
                          {batch.name}
                          {isLargest && (
                            <span className="ml-2 px-2 py-0.5 rounded-md bg-[#FF6600]/10 text-[var(--w-accent-ink)] text-xs font-medium border border-[#FF6600]/25">
                              Largest
                            </span>
                          )}
                          {isNewest && (
                            <span className="ml-2 px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs font-medium border border-emerald-500/25">
                              Latest
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-2 text-muted-foreground font-mono">
                          {batchToShortFormat(batch.name)}
                        </td>
                        <td className="py-3 px-2 text-right font-mono tabular-nums">
                          {batch.count.toLocaleString()}
                        </td>
                        <td className="py-3 px-2 text-right text-muted-foreground font-mono tabular-nums">
                          {percentage}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </HackerCard>
        </motion.div>

        {/* Footer note */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
          className="mt-8 rounded-xl border border-border px-4 py-3 bg-card"
        >
          <div className="text-xs text-muted-foreground">
            Showing analytics for <span className="font-mono tabular-nums text-foreground">{batchStats.totalBatches}</span> batches spanning{' '}
            <span className="font-mono tabular-nums text-foreground">{batchStats.totalCompanies.toLocaleString()}</span> companies
          </div>
        </motion.div>
      </div>
    </div>
  );
}
