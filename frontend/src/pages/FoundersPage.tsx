import { Link } from 'react-router-dom';
import { useApp } from '../contexts/AppContext';
import { PaulGrahamEssays } from '../components/PaulGrahamEssays';
import { EmailSubscription } from '../components/EmailSubscription';
import { DataInsightsSVG } from '../components/illustrations/CustomSVGs';
import { PageHeader, SectionHeader } from '../components/ui/PageHeader';
import { TrendingUp, ArrowRight, Wrench, Map } from 'lucide-react';

export function FoundersPage() {
  const { stats } = useApp();

  const totalCompanies = stats?.total_companies || 0;
  const totalCountries = stats?.by_country ? Object.keys(stats.by_country).length : 0;

  return (
    <div className="min-h-screen bg-background font-sans">
      <div className="container mx-auto px-4 py-12">
        {/* Header */}
        <div className="max-w-6xl mx-auto mb-10">
          <div className="flex items-start gap-4">
            <DataInsightsSVG className="w-10 h-10 sm:w-12 sm:h-12 flex-shrink-0 mt-1" />
            <div className="flex-1 min-w-0">
              <PageHeader
                className="mb-0"
                title="For Founders"
                subtitle="Paul Graham essays and daily YC updates"
              />
            </div>
          </div>
        </div>

        {/* Founder Tools - Quick Links */}
        <div className="max-w-6xl mx-auto mb-8">
          <SectionHeader title="Founder Tools" />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Link
              to="/funding"
              className="flex items-center gap-3 p-4 rounded-xl border border-border bg-card hover:border-[#FF6600]/40 transition-colors group"
            >
              <div className="w-10 h-10 bg-[#FF6600] rounded-lg flex items-center justify-center flex-shrink-0">
                <TrendingUp className="w-5 h-5 text-black" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold">Fundraising Tracker</div>
                <div className="text-xs text-muted-foreground">Funding network by sector</div>
              </div>
              <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-[var(--w-accent-ink)] group-hover:translate-x-1 transition-all flex-shrink-0" />
            </Link>
            <Link
              to="/tools"
              className="flex items-center gap-3 p-4 rounded-xl border border-border bg-card hover:border-[#FF6600]/40 transition-colors group"
            >
              <div className="w-10 h-10 bg-[#FF6600] rounded-lg flex items-center justify-center flex-shrink-0">
                <Wrench className="w-5 h-5 text-black" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold">All Founder Tools</div>
                <div className="text-xs text-muted-foreground">Idea validator, batch wrapped, fundraising</div>
              </div>
              <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-[var(--w-accent-ink)] group-hover:translate-x-1 transition-all flex-shrink-0" />
            </Link>
            <Link
              to="/roadmap"
              className="flex items-center gap-3 p-4 rounded-xl border border-border bg-card hover:border-[#FF6600]/40 transition-colors group"
            >
              <div className="w-10 h-10 bg-[#FF6600] rounded-lg flex items-center justify-center flex-shrink-0">
                <Map className="w-5 h-5 text-black" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold">Product Roadmap</div>
                <div className="text-xs text-muted-foreground">Vote on features</div>
              </div>
              <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-[var(--w-accent-ink)] group-hover:translate-x-1 transition-all flex-shrink-0" />
            </Link>
          </div>
        </div>

        {/* Paul Graham Essays + Email Subscription */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8 max-w-6xl mx-auto">
          <PaulGrahamEssays />
          <EmailSubscription />
        </div>

        {/* YC Database Insights */}
        {stats && (
          <div className="max-w-6xl mx-auto">
            <div className="bg-card border border-border rounded-xl p-6">
              <h2 className="text-xl font-semibold tracking-tight mb-2 text-foreground">YC Database Insights</h2>
              <p className="text-muted-foreground mb-5 text-sm">
                Comprehensive data on{' '}
                <span className="font-mono tabular-nums">{totalCompanies.toLocaleString()}</span> Y Combinator companies across{' '}
                <span className="font-mono tabular-nums">{Object.keys(stats.by_batch || {}).length}</span> batches
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <div className="text-muted-foreground text-xs mb-1">Total companies</div>
                  <div className="text-2xl font-bold font-mono tabular-nums">{totalCompanies.toLocaleString()}</div>
                </div>
                <div>
                  <div className="text-muted-foreground text-xs mb-1">Currently hiring</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                    {(stats.hiring ?? 0).toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-muted-foreground text-xs mb-1">Total batches</div>
                  <div className="text-2xl font-bold font-mono tabular-nums">
                    {Object.keys(stats.by_batch || {}).length}
                  </div>
                </div>
                <div>
                  <div className="text-muted-foreground text-xs mb-1">Countries</div>
                  <div className="text-2xl font-bold font-mono tabular-nums">{totalCountries}</div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
