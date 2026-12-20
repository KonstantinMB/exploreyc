import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { HackerCard } from './ui/hacker-card';
import { TrendingUp, Building2, Globe2, Briefcase, Zap, Calendar } from 'lucide-react';
import type { Stats } from '../lib/api';

interface AdvancedAnalyticsProps {
  stats: Stats;
}

const container = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.08, delayChildren: 0.1 },
  },
};

const item = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0 },
};

export function AdvancedAnalytics({ stats }: AdvancedAnalyticsProps) {
  const batchTimelineData = useMemo(() => {
    return Object.entries(stats.by_batch)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-20)
      .map(([batch, count]) => ({
        batch: batch.replace(/^(Summer|Winter|Spring|Fall)\s(\d{4})$/, (_, season, year) => `${season.slice(0, 1)}${year.slice(-2)}`),
        fullBatch: batch,
        companies: count,
      }));
  }, [stats.by_batch]);

  const maxBatchValue = Math.max(1, ...batchTimelineData.map(d => d.companies));

  const industryData = useMemo(() => {
    return Object.entries(stats.by_industry)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10)
      .map(([industry, count]) => ({ name: industry, value: count }));
  }, [stats.by_industry]);

  const maxIndustryValue = Math.max(1, ...industryData.map(d => d.value));

  const countryData = useMemo(() => {
    return Object.entries(stats.by_country)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10)
      .map(([country, count]) => ({ name: country, value: count }));
  }, [stats.by_country]);

  const maxCountryValue = Math.max(1, ...countryData.map(d => d.value));

  const statusData = useMemo(() => {
    return Object.entries(stats.by_status).map(([status, count]) => ({ name: status, value: count }));
  }, [stats.by_status]);

  const maxStatusValue = Math.max(1, ...statusData.map(d => d.value));

  const hiringRate = stats.total_companies > 0
    ? (stats.hiring / stats.total_companies) * 100
    : 0;

  const linePoints = batchTimelineData.map((d, i) => {
    const x = batchTimelineData.length > 1 ? (i / (batchTimelineData.length - 1)) * 100 : 50;
    const y = 100 - (d.companies / maxBatchValue) * 100;
    return { x, y };
  });

  const linePath = linePoints
    .map(({ x, y }, i) => `${i === 0 ? 'M' : 'L'} ${x},${y}`)
    .join(' ');

  const areaPath = linePoints.length > 0
    ? `M 0,100 ${linePoints.map(({ x, y }) => `L ${x},${y}`).join(' ')} L 100,100 Z`
    : '';

  return (
    <motion.div
      variants={container}
      initial="hidden"
      animate="show"
      className="space-y-6 font-sans"
    >
      {/* Batch Timeline - Area Chart */}
      <motion.div variants={item}>
        <HackerCard className="p-6">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="h-5 w-5 text-[var(--w-accent-ink)]" />
            <h3 className="font-semibold tracking-tight">Batch Growth Timeline</h3>
            <span className="text-xs text-muted-foreground ml-auto">Last 20 batches</span>
          </div>

          <div className="w-full h-[280px] relative">
            <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
              {[0, 25, 50, 75, 100].map(y => (
                <line
                  key={y}
                  x1="0"
                  y1={y}
                  x2="100"
                  y2={y}
                  stroke="currentColor"
                  strokeWidth="0.15"
                  opacity="0.12"
                  vectorEffect="non-scaling-stroke"
                />
              ))}

              <defs>
                <linearGradient id="batchGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FF6600" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#FF6600" stopOpacity="0.03" />
                </linearGradient>
              </defs>

              {linePoints.length > 0 && (
                <>
                  <path d={areaPath} fill="url(#batchGradient)" />
                  <path
                    d={linePath}
                    stroke="#FF6600"
                    strokeWidth="1.5"
                    fill="none"
                    vectorEffect="non-scaling-stroke"
                  />
                </>
              )}
            </svg>

            <div className="absolute -bottom-6 left-0 right-0 flex justify-between px-2 text-xs text-muted-foreground font-mono">
              <span>{batchTimelineData[0]?.batch}</span>
              <span>{batchTimelineData[Math.floor(batchTimelineData.length / 2)]?.batch}</span>
              <span>{batchTimelineData[batchTimelineData.length - 1]?.batch}</span>
            </div>
          </div>

          <div className="mt-8 pt-4 border-t border-border flex items-center gap-2 text-xs text-muted-foreground">
            <span>Peak:</span>
            <span className="font-mono tabular-nums font-medium text-foreground">{maxBatchValue.toLocaleString()} companies</span>
          </div>
        </HackerCard>
      </motion.div>

      {/* Two column layout for Industry & Status */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <motion.div variants={item}>
          <HackerCard className="p-6 h-full">
            <div className="flex items-center gap-2 mb-4">
              <Building2 className="h-5 w-5 text-[var(--w-accent-ink)]" />
              <h3 className="font-semibold tracking-tight">Top Industries</h3>
            </div>

            <div className="space-y-3">
              {industryData.map((entry, index) => {
                const percentage = (entry.value / maxIndustryValue) * 100;
                return (
                  <div key={entry.name}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm truncate flex-1 pr-2">
                        <span className="text-muted-foreground font-mono text-xs mr-1.5">{index + 1}.</span>
                        {entry.name.length > 25 ? `${entry.name.slice(0, 25)}...` : entry.name}
                      </span>
                      <span className="text-xs text-muted-foreground font-mono tabular-nums">
                        {entry.value.toLocaleString()}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                      <motion.div
                        className="h-full bg-[#ff6600]"
                        initial={{ width: 0 }}
                        animate={{ width: `${percentage}%` }}
                        transition={{ duration: 0.6, delay: 0.05 + index * 0.03 }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </HackerCard>
        </motion.div>

        <motion.div variants={item}>
          <HackerCard className="p-6 h-full">
            <div className="flex items-center gap-2 mb-4">
              <Briefcase className="h-5 w-5 text-[var(--w-accent-ink)]" />
              <h3 className="font-semibold tracking-tight">Company Status</h3>
            </div>

            <div className="space-y-3">
              {statusData.map((entry, index) => {
                const percentage = (entry.value / maxStatusValue) * 100;
                const barColor = entry.name === 'Active' ? '#10b981' : entry.name === 'Inactive' ? '#ef4444' : '#ff6600';
                return (
                  <div key={entry.name}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm">{entry.name}</span>
                      <span className="text-xs text-muted-foreground font-mono tabular-nums">
                        {entry.value.toLocaleString()}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                      <motion.div
                        className="h-full"
                        style={{ backgroundColor: barColor }}
                        initial={{ width: 0 }}
                        animate={{ width: `${percentage}%` }}
                        transition={{ duration: 0.6, delay: 0.05 + index * 0.03 }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </HackerCard>
        </motion.div>
      </div>

      {/* Geographic Distribution */}
      <motion.div variants={item}>
        <HackerCard className="p-6">
          <div className="flex items-center gap-2 mb-4">
            <Globe2 className="h-5 w-5 text-[var(--w-accent-ink)]" />
            <h3 className="font-semibold tracking-tight">Geographic Distribution</h3>
            <span className="text-xs text-muted-foreground ml-auto">Top 10 countries</span>
          </div>

          <div className="space-y-3">
            {countryData.map((entry, index) => {
              const percentage = (entry.value / maxCountryValue) * 100;
              return (
                <div key={entry.name}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm truncate flex-1 pr-2">
                      <span className="text-muted-foreground font-mono text-xs mr-1.5">{index + 1}.</span>
                      {entry.name}
                    </span>
                    <span className="text-xs text-muted-foreground font-mono tabular-nums">
                      {entry.value.toLocaleString()}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                    <motion.div
                      className="h-full bg-foreground/70"
                      initial={{ width: 0 }}
                      animate={{ width: `${percentage}%` }}
                      transition={{ duration: 0.6, delay: 0.05 + index * 0.03 }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </HackerCard>
      </motion.div>

      {/* Key Metrics Grid */}
      <motion.div variants={item} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <HackerCard className="p-4">
          <div className="flex items-center gap-2 mb-2">
            <Zap className="h-4 w-4 text-[var(--w-accent-ink)]" />
            <span className="text-xs text-muted-foreground">Hiring rate</span>
          </div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[var(--w-accent-ink)]">
            {hiringRate.toFixed(1)}%
          </div>
        </HackerCard>

        <HackerCard className="p-4">
          <div className="flex items-center gap-2 mb-2">
            <Calendar className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <span className="text-xs text-muted-foreground">Batches</span>
          </div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-foreground">
            {Object.keys(stats.by_batch).length}
          </div>
        </HackerCard>

        <HackerCard className="p-4">
          <div className="flex items-center gap-2 mb-2">
            <Globe2 className="h-4 w-4 text-[var(--w-accent-ink)]" />
            <span className="text-xs text-muted-foreground">Countries</span>
          </div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-foreground">
            {Object.keys(stats.by_country).length}
          </div>
        </HackerCard>

        <HackerCard className="p-4">
          <div className="flex items-center gap-2 mb-2">
            <Building2 className="h-4 w-4 text-[var(--w-accent-ink)]" />
            <span className="text-xs text-muted-foreground">Industries</span>
          </div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-foreground">
            {Object.keys(stats.by_industry).length}
          </div>
        </HackerCard>
      </motion.div>
    </motion.div>
  );
}
