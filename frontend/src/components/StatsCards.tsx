import { motion } from 'framer-motion';
import { Building2, Briefcase, TrendingUp, Globe } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { formatNumber } from '../lib/utils';

interface StatsCardsProps {
  totalCompanies: number;
  hiring: number;
  topBatch?: { batch: string; count: number };
  topCountry?: { country: string; count: number };
}

export function StatsCards({ totalCompanies, hiring, topBatch, topCountry }: StatsCardsProps) {
  const total = totalCompanies ?? 0;
  const hireCount = hiring ?? 0;
  const stats = [
    {
      title: 'Total Companies',
      value: formatNumber(total),
      icon: Building2,
    },
    {
      title: 'Currently Hiring',
      value: formatNumber(hireCount),
      subtitle: `${total > 0 ? ((hireCount / total) * 100).toFixed(1) : 0}% of total`,
      icon: Briefcase,
    },
    {
      title: 'Top Batch',
      value: topBatch?.batch || 'N/A',
      subtitle: topBatch ? `${formatNumber(topBatch.count)} companies` : undefined,
      icon: TrendingUp,
    },
    {
      title: 'Top Region',
      value: topCountry?.country || 'N/A',
      subtitle: topCountry ? `${formatNumber(topCountry.count)} companies` : undefined,
      icon: Globe,
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6 font-sans">
      {stats.map((stat, index) => (
        <motion.div
          key={stat.title}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: index * 0.05 }}
        >
          <Card className="rounded-xl border border-border bg-card hover:border-[#FF6600]/40 transition-colors">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{stat.title}</CardTitle>
              <stat.icon className="h-4 w-4 text-[var(--w-accent-ink)]" />
            </CardHeader>
            <CardContent>
              <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums truncate text-foreground" title={String(stat.value)}>
                {stat.value}
              </div>
              {stat.subtitle && (
                <p className="text-xs text-muted-foreground font-mono tabular-nums mt-1">{stat.subtitle}</p>
              )}
            </CardContent>
          </Card>
        </motion.div>
      ))}
    </div>
  );
}
