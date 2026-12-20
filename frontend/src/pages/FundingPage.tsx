import { useState, useCallback, useMemo } from 'react';
import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import { TrendingUp, DollarSign, Building2, Users, Database, Share2, Twitter, Loader2 } from 'lucide-react';
import { apiClient } from '../lib/api';
import { TopInvestorsView } from '../components/funding/TopInvestorsView';
import { TopFundedCompaniesView } from '../components/funding/TopFundedCompaniesView';
import { FundingTimelineChart } from '../components/funding/FundingTimelineChart';
import { HackerCard } from '../components/ui/hacker-card';
import { PageHeader } from '../components/ui/PageHeader';
import { CompanyDetailModal } from '../components/CompanyDetailModal';
import { Button } from '../components/ui/button';

export function FundingPage() {
  const [selectedCompanyId, setSelectedCompanyId] = useState<number | null>(null);
  const [minYear, setMinYear] = useState<number>(2020); // Filter: show companies from this year onwards (default 2020 for better performance)

  // Fetch funding stats
  const { data: stats, isLoading: statsLoading, error: statsError } = useQuery({
    queryKey: ['funding-stats'],
    queryFn: async () => {
      const response = await apiClient.getFundingStats();
      return response.data;
    },
    retry: false, // Don't retry if tables don't exist
  });

  // Fetch funding network
  const { data: network, isLoading: networkLoading } = useQuery({
    queryKey: ['funding-network'],
    queryFn: async () => {
      const response = await apiClient.getFundingNetwork();
      return response.data;
    },
  });

  // Fetch full company data when selected
  const { data: selectedCompany } = useQuery({
    queryKey: ['company', selectedCompanyId],
    queryFn: async () => {
      if (!selectedCompanyId) return null;
      const response = await apiClient.getCompany(selectedCompanyId);
      return response.data;
    },
    enabled: !!selectedCompanyId,
    retry: false,
  });

  // Filter network data by minimum year
  const filteredNetwork = useMemo(() => {
    if (!network) return null;

    const extractYear = (batch: string): number => {
      const match = batch.match(/\d{4}/);
      return match ? parseInt(match[0]) : 0;
    };

    const filteredCompanies = network.companies.filter((company) => {
      const year = extractYear(company.batch);
      return year >= minYear;
    });

    // Filter investors and connections based on filtered companies
    const companyIds = new Set(filteredCompanies.map(c => c.id));
    const filteredConnections = network.connections.filter(
      conn => companyIds.has(conn.company_id)
    );
    const investorIds = new Set(filteredConnections.map(c => c.investor_id));
    const filteredInvestors = network.investors.filter(
      inv => investorIds.has(inv.id)
    );

    return {
      companies: filteredCompanies,
      investors: filteredInvestors,
      connections: filteredConnections,
    };
  }, [network, minYear]);

  // Get available years for the filter
  const availableYears = useMemo(() => {
    if (!network?.companies?.length) return [];
    const years = network.companies.map(c => {
      const match = c.batch.match(/\d{4}/);
      return match ? parseInt(match[0]) : 0;
    }).filter(y => y > 0);
    const uniqueYears = Array.from(new Set(years)).sort();
    return uniqueYears;
  }, [network]);

  const handleCompanyClick = useCallback((companyId: number) => {
    setSelectedCompanyId(companyId);
  }, []);

  // Format large numbers
  const formatCurrency = (amount: number) => {
    if (amount >= 1_000_000_000) {
      return `$${(amount / 1_000_000_000).toFixed(2)}B`;
    }
    if (amount >= 1_000_000) {
      return `$${(amount / 1_000_000).toFixed(1)}M`;
    }
    return `$${(amount / 1_000).toFixed(0)}K`;
  };

  // Generate structured data for SEO
  const structuredData = useMemo(() => {
    if (!filteredNetwork?.companies.length || !stats) return null;

    const topCompanies = filteredNetwork.companies.slice(0, 10);

    return {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'BreadcrumbList',
          'itemListElement': [
            {
              '@type': 'ListItem',
              'position': 1,
              'name': 'Home',
              'item': 'https://yc-explorer.com'
            },
            {
              '@type': 'ListItem',
              'position': 2,
              'name': 'Funding',
              'item': 'https://yc-explorer.com/funding'
            }
          ]
        },
        {
          '@type': 'ItemList',
          'name': 'Top YC Companies by Funding',
          'description': `Ranking of ${filteredNetwork.companies.length} Y Combinator startups by total funding raised`,
          'numberOfItems': filteredNetwork.companies.length,
          'itemListOrder': 'https://schema.org/ItemListOrderDescending',
          'itemListElement': topCompanies.map((company, index) => ({
            '@type': 'ListItem',
            'position': index + 1,
            'item': {
              '@type': 'Organization',
              'name': company.name,
              'url': `https://yc-explorer.com/company/${company.slug}`,
              'description': `${company.industry} company from ${company.batch}`,
              'foundingDate': company.batch,
              'slogan': company.industry
            }
          }))
        },
        {
          '@type': 'Dataset',
          'name': 'YC Company Funding Data',
          'description': 'Comprehensive funding data for Y Combinator portfolio companies',
          'url': 'https://yc-explorer.com/funding',
          'dateModified': new Date().toISOString(),
          'datePublished': '2024-01-01',
          'creator': {
            '@type': 'Organization',
            'name': 'ExploreYC'
          },
          'distribution': {
            '@type': 'DataDownload',
            'encodingFormat': 'application/json',
            'contentUrl': 'https://yc-explorer.com/api/funding/network'
          }
        }
      ]
    };
  }, [filteredNetwork, stats]);

  // Social share functions
  const shareToTwitter = useCallback(() => {
    if (!stats) return;
    const text = `Check out the top YC companies by funding! $${(stats.total_funding_usd / 1_000_000_000).toFixed(1)}B raised across ${stats.total_funded_companies} startups 🚀`;
    const url = 'https://yc-explorer.com/funding';
    window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`, '_blank');
  }, [stats]);

  const copyLink = useCallback(() => {
    navigator.clipboard.writeText('https://yc-explorer.com/funding');
    // Could add a toast notification here
  }, []);

  // Animation variants
  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.06,
        delayChildren: 0.1,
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
        {/* Primary Meta Tags */}
        <title>
          {filteredNetwork?.companies.length
            ? `Top ${filteredNetwork.companies.length} YC Companies by Funding (2025) | ExploreYC`
            : 'YC Startup Funding Leaderboard 2025 | Y Combinator Companies Ranked'
          }
        </title>
        <meta
          name="description"
          content={
            filteredNetwork?.companies.length && stats
              ? `Explore ${filteredNetwork.companies.length} YC-backed startups ranked by funding. Total: $${(stats.total_funding_usd / 1_000_000_000).toFixed(1)}B raised. Updated ${new Date().toLocaleDateString()}. See which Y Combinator companies raised the most.`
              : 'Complete ranking of Y Combinator startups by total funding raised. Explore 5000+ YC companies, investment data, and unicorns. Updated daily with latest funding rounds.'
          }
        />
        <meta name="keywords" content="YC funding, Y Combinator startups, startup funding leaderboard, YC companies ranked, venture capital, startup investment data, YC unicorns, tech startup funding" />
        <link rel="canonical" href="https://yc-explorer.com/funding" />

        {/* Open Graph / Facebook */}
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://yc-explorer.com/funding" />
        <meta
          property="og:title"
          content={
            filteredNetwork?.companies.length
              ? `Top ${filteredNetwork.companies.length} YC Companies by Funding`
              : 'YC Startup Funding Leaderboard - Y Combinator Rankings'
          }
        />
        <meta
          property="og:description"
          content={
            stats
              ? `$${(stats.total_funding_usd / 1_000_000_000).toFixed(1)}B raised across ${stats.total_funded_companies} YC startups. See the complete ranking!`
              : 'Discover which Y Combinator startups raised the most funding. Complete leaderboard updated daily.'
          }
        />
        <meta property="og:image" content="https://yc-explorer.com/og-funding.png" />

        {/* Twitter */}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:url" content="https://yc-explorer.com/funding" />
        <meta
          name="twitter:title"
          content={
            filteredNetwork?.companies.length
              ? `Top ${filteredNetwork.companies.length} YC Companies by Funding`
              : 'YC Startup Funding Leaderboard'
          }
        />
        <meta
          name="twitter:description"
          content={
            stats
              ? `$${(stats.total_funding_usd / 1_000_000_000).toFixed(1)}B raised. See the full ranking →`
              : 'Complete ranking of Y Combinator startups by funding.'
          }
        />
        <meta name="twitter:image" content="https://yc-explorer.com/og-funding.png" />

        {/* Additional SEO */}
        <meta name="author" content="ExploreYC" />
        <meta name="robots" content="index, follow, max-image-preview:large" />
        <meta name="googlebot" content="index, follow" />

        {/* Structured Data for Rich Snippets */}
        {structuredData && (
          <script type="application/ld+json">
            {JSON.stringify(structuredData)}
          </script>
        )}
      </Helmet>

      <div className="min-h-screen bg-background font-sans pb-24">
        <div className="container mx-auto px-4 py-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8"
          >
            <PageHeader
              className="mb-4"
              title="YC Funding Leaderboard"
              subtitle={
                filteredNetwork?.companies.length
                  ? `${filteredNetwork.companies.length} Y Combinator startups ranked by total funding`
                  : 'Interactive visualization of YC portfolio funding and investor connections'
              }
              actions={
                stats ? (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={shareToTwitter}
                      className="gap-2 rounded-md"
                    >
                      <Twitter className="h-4 w-4" />
                      Share
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={copyLink}
                      className="gap-2 rounded-md"
                    >
                      <Share2 className="h-4 w-4" />
                      Copy Link
                    </Button>
                  </>
                ) : undefined
              }
            />

            {/* Freshness Indicator */}
            {filteredNetwork?.companies.length ? (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-emerald-500/10 border border-emerald-500/25 rounded-md text-xs text-emerald-700 dark:text-emerald-400">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                <span>
                  Updated{' '}
                  <span className="font-mono tabular-nums">
                    {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </span>
                </span>
              </div>
            ) : null}
          </motion.div>

          {/* Setup Required Message */}
          {!statsLoading && (!stats || statsError) && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-8"
            >
              <HackerCard className="p-8">
                <div className="text-center max-w-2xl mx-auto">
                  <div className="w-14 h-14 mx-auto mb-5 rounded-xl bg-[#FF6600]/10 border border-[#FF6600]/25 flex items-center justify-center">
                    <Database className="h-7 w-7 text-[#FF6600]" />
                  </div>
                  <h2 className="text-2xl font-semibold tracking-tight mb-3 text-foreground">
                    Setup Required
                  </h2>
                  <p className="text-muted-foreground text-sm mb-6">
                    The funding feature requires database migrations to be run.
                  </p>
                  <div className="bg-muted/30 border border-border rounded-xl p-6 text-left">
                    <div className="text-sm space-y-3">
                      <div className="flex items-start gap-3">
                        <span className="font-mono tabular-nums text-[var(--w-accent-ink)] font-semibold">1.</span>
                        <div>
                          <strong className="text-foreground">Run Migration</strong>
                          <div className="text-muted-foreground mt-1">
                            Go to Supabase Dashboard → SQL Editor and run the funding data migration
                          </div>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <span className="font-mono tabular-nums text-[var(--w-accent-ink)] font-semibold">2.</span>
                        <div>
                          <strong className="text-foreground">Add Mock Data (Optional)</strong>
                          <div className="text-muted-foreground mt-1">
                            Test the UI immediately with sample data
                          </div>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <span className="font-mono tabular-nums text-[var(--w-accent-ink)] font-semibold">3.</span>
                        <div>
                          <strong className="text-foreground">Connect Coresignal (Later)</strong>
                          <div className="text-muted-foreground mt-1">
                            Add your Coresignal API key to fetch real funding data
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="mt-6 pt-6 border-t border-border">
                      <div className="text-xs text-muted-foreground">
                        See{' '}
                        <code className="bg-muted px-2 py-1 rounded-md font-mono text-[var(--w-accent-ink)]">
                          SETUP_FUNDING.md
                        </code>{' '}
                        in the repository for detailed instructions
                      </div>
                    </div>
                  </div>
                </div>
              </HackerCard>
            </motion.div>
          )}

          {/* Quick Stats Grid */}
          {!statsLoading && stats && (
            <motion.div
              variants={containerVariants}
              initial="hidden"
              animate="show"
              className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8"
            >
              <motion.div variants={itemVariants}>
                <HackerCard className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-emerald-500/10 rounded-lg">
                      <DollarSign className="h-5 w-5 text-emerald-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs text-muted-foreground mb-1">
                        Total raised
                      </div>
                      <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {formatCurrency(stats.total_funding_usd)}
                      </div>
                    </div>
                  </div>
                </HackerCard>
              </motion.div>

              <motion.div variants={itemVariants}>
                <HackerCard className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-[#FF6600]/10 rounded-lg">
                      <Building2 className="h-5 w-5 text-[#FF6600]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs text-muted-foreground mb-1">
                        Funded companies
                      </div>
                      <div className="text-2xl font-bold font-mono text-[var(--w-accent-ink)] tabular-nums">
                        {stats.total_funded_companies.toLocaleString()}
                      </div>
                    </div>
                  </div>
                </HackerCard>
              </motion.div>

              <motion.div variants={itemVariants}>
                <HackerCard className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-[#FF6600]/10 rounded-lg">
                      <TrendingUp className="h-5 w-5 text-[#FF6600]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs text-muted-foreground mb-1">
                        Average funding
                      </div>
                      <div className="text-2xl font-bold font-mono text-foreground tabular-nums">
                        {formatCurrency(stats.avg_funding_per_company)}
                      </div>
                    </div>
                  </div>
                </HackerCard>
              </motion.div>

              <motion.div variants={itemVariants}>
                <HackerCard className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-[#FF6600]/10 rounded-lg">
                      <Users className="h-5 w-5 text-[#FF6600]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs text-muted-foreground mb-1">
                        Unicorns
                      </div>
                      <div className="text-2xl font-bold font-mono text-foreground tabular-nums">
                        {stats.top_funded_companies.filter(c => c.valuation_usd && c.valuation_usd >= 1_000_000_000).length}
                      </div>
                    </div>
                  </div>
                </HackerCard>
              </motion.div>
            </motion.div>
          )}

          {/* Year Filter */}
          {!networkLoading && network && availableYears.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 }}
              className="mb-6"
            >
              <HackerCard className="p-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <Database className="h-5 w-5 text-[#FF6600] shrink-0" />
                    <div>
                      <div className="text-sm font-medium">Filter by Year</div>
                      <div className="text-xs text-muted-foreground">
                        Showing companies from <span className="font-mono tabular-nums">{minYear}</span> onwards ·{' '}
                        <span className="font-mono tabular-nums">{filteredNetwork?.companies.length || 0}</span> companies
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <input
                      type="range"
                      min={availableYears[0]}
                      max={availableYears[availableYears.length - 1]}
                      value={minYear}
                      onChange={(e) => setMinYear(parseInt(e.target.value))}
                      className="w-48 accent-[#FF6600]"
                    />
                    <select
                      value={minYear}
                      onChange={(e) => setMinYear(parseInt(e.target.value))}
                      className="px-3 py-1.5 bg-background border border-border rounded-md font-mono tabular-nums text-sm"
                    >
                      {availableYears.map((year) => (
                        <option key={year} value={year}>
                          {year}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </HackerCard>
            </motion.div>
          )}

          {/* Funding Timeline Chart */}
          {!networkLoading && filteredNetwork && filteredNetwork.companies.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="mb-8"
            >
              <HackerCard className="p-6">
                <FundingTimelineChart companies={filteredNetwork.companies} />
              </HackerCard>
            </motion.div>
          )}

          {/* Funding Visualization */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="relative"
          >
            {networkLoading ? (
              <div className="flex items-center justify-center py-24">
                <div className="text-center">
                  <Loader2 className="h-8 w-8 animate-spin text-[#FF6600] mx-auto mb-3" />
                  <div className="text-sm text-muted-foreground">
                    Loading funding data…
                  </div>
                </div>
              </div>
            ) : filteredNetwork ? (
              <>
                {/* Show Top Investors if we have investor data */}
                {filteredNetwork.investors.length > 0 ? (
                  <TopInvestorsView
                    investors={filteredNetwork.investors}
                    companies={filteredNetwork.companies}
                    connections={filteredNetwork.connections}
                    onCompanyClick={handleCompanyClick}
                  />
                ) : filteredNetwork.companies.length > 0 ? (
                  /* Fallback: Show Top Funded Companies if no investors but have companies */
                  <>
                    <TopFundedCompaniesView
                      companies={filteredNetwork.companies}
                      onCompanyClick={handleCompanyClick}
                    />
                    <div className="mt-6 p-3 bg-muted/30 border border-border rounded-xl text-center">
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        Data covers <span className="font-mono tabular-nums">{filteredNetwork.companies.length}</span> YC startups — acquisition for remaining companies is in progress.
                      </p>
                    </div>
                  </>
                ) : (
                  <div className="flex items-center justify-center py-24">
                    <div className="text-center text-muted-foreground">
                      <div className="text-lg font-medium mb-2">No funding data available</div>
                      <div className="text-sm">
                        Run enrichment to populate funding data
                      </div>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="flex items-center justify-center py-24">
                <div className="text-center text-muted-foreground">
                  <div className="text-lg font-medium mb-2">No funding data available</div>
                  <div className="text-sm">
                    Run enrichment to populate funding data
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </div>

        {/* Company Detail Modal */}
        {selectedCompanyId && selectedCompany && (
          <CompanyDetailModal
            company={selectedCompany}
            open={true}
            onClose={() => setSelectedCompanyId(null)}
            showViewFullPage
          />
        )}
      </div>
    </>
  );
}
