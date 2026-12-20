import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Link, useSearchParams } from 'react-router-dom';
import { Zap, AlertCircle, Search, Loader2, ArrowRight } from 'lucide-react';
import axios from 'axios';
import { parseIntelligence } from '../lib/intelligenceParser';
import type { ParsedIntelligence } from '../lib/intelligenceParser';
import { EnhancedLoadingState } from '../components/intelligence/EnhancedLoadingState';
import { SourcesAccordion } from '../components/intelligence/SourcesAccordion';
import { HeroSection } from '../components/intelligence/HeroSection';
import { MetricsGrid } from '../components/intelligence/MetricsGrid';
import { CompanyOverviewGrid } from '../components/intelligence/CompanyOverviewGrid';
import { FundingRoundsSection } from '../components/intelligence/FundingRoundsSection';
import { StatisticsSection } from '../components/intelligence/StatisticsSection';
import { LeadershipSection } from '../components/intelligence/LeadershipSection';
import { ProductMarketSection } from '../components/intelligence/ProductMarketSection';
import { TimelineSection } from '../components/intelligence/TimelineSection';

interface ResearchResult {
  company_name?: string;
  research?: string;
  citations?: string[];
  timestamp?: string;
  model?: string;
  success: boolean;
  error?: string;
}

export function CompanyIntelligencePage() {
  const [searchParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState(() => {
    const qParam = searchParams.get('q');
    return qParam ? decodeURIComponent(qParam) : '';
  });
  const [result, setResult] = useState<ResearchResult | null>(null);
  const [parsedIntelligence, setParsedIntelligence] = useState<ParsedIntelligence | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  // Auto-search if q parameter is provided
  useEffect(() => {
    const qParam = searchParams.get('q');
    if (qParam && !hasSearched) {
      setSearchInput(decodeURIComponent(qParam));
      performSearch(decodeURIComponent(qParam));
    }
  }, [searchParams, hasSearched]);

  const performSearch = async (companyName: string) => {
    if (!companyName.trim()) {
      setError('Please enter a company name');
      return;
    }

    setLoading(true);
    setError(null);
    setHasSearched(true);

    try {
      const apiUrl = import.meta.env.VITE_API_URL || '';
      const baseURL = apiUrl || window.location.origin;

      const response = await axios.post(`${baseURL}/api/research/company`, {
        company_name: companyName,
      });

      if (response.data.success) {
        setResult(response.data);
        const parsed = parseIntelligence(
          response.data.company_name || companyName,
          response.data.research || '',
          response.data.timestamp || new Date().toISOString()
        );
        setParsedIntelligence(parsed);
      } else {
        setError(response.data.error || 'Failed to research company');
        setResult(null);
        setParsedIntelligence(null);
      }
    } catch (err: unknown) {
      const axiosErr = axios.isAxiosError<{ detail?: string }>(err) ? err : null;
      const message =
        axiosErr?.response?.data?.detail ||
        (err instanceof Error ? err.message : null) ||
        'Failed to research company';
      setError(message);
      setResult(null);
      console.error('Research error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    performSearch(searchInput);
  };

  return (
    <div className="bg-background font-sans">
      <div className="container mx-auto px-4 py-10 md:py-12 max-w-3xl">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 mb-2">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl border border-border bg-muted/40 text-[var(--w-accent-ink)]">
                <Zap className="h-5 w-5" />
              </div>
              <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-foreground">
                Company Intelligence
              </h1>
            </div>
            <Link
              to="/research-hub"
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background hover:bg-muted px-3 py-1.5 text-xs font-medium text-foreground transition-colors"
            >
              Research Hub
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <p className="text-sm text-muted-foreground">
            Get real-time research, news, and market intelligence for any YC company
          </p>
        </motion.div>

        {/* Search Form */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.08 }}
          className="mb-8"
        >
          <form onSubmit={handleSearch} className="space-y-3">
            <div className="relative">
              <input
                type="text"
                placeholder="Search for a company (e.g. OpenAI, Stripe, Figma)"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                disabled={loading}
                className="w-full px-4 py-2.5 pr-11 rounded-md border border-border bg-background text-base placeholder:text-muted-foreground focus:outline-none focus:border-[#ff6600] focus:ring-2 focus:ring-[#ff6600]/20 transition-colors disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={loading}
                aria-label="Search company"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full px-4 py-2.5 rounded-md bg-[#ff6600] text-black font-semibold hover:bg-[#ff8030] disabled:opacity-50 text-sm transition-colors flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Researching…
                </>
              ) : (
                <>
                  <Zap className="h-4 w-4" />
                  Get Intelligence
                </>
              )}
            </button>
          </form>
        </motion.div>

        {/* Error Message */}
        {error && hasSearched && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className={`mb-6 p-5 rounded-xl border flex items-start gap-3 ${
              error.includes('Rate limit')
                ? 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400'
                : 'border-destructive/30 bg-destructive/10 text-destructive'
            }`}
          >
            <AlertCircle className="h-5 w-5 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold mb-1">
                {error.includes('Rate limit') ? 'Rate Limit Reached' : 'Research Unavailable'}
              </p>
              <p className="text-sm mb-3">{error}</p>
              {error.includes('Rate limit') && (
                <Link
                  to="/research-hub"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#ff6600] text-black font-semibold hover:bg-[#ff8030] text-xs transition-colors"
                >
                  Explore Other Research →
                </Link>
              )}
            </div>
          </motion.div>
        )}

        {/* Results */}
        {hasSearched && !error && result && parsedIntelligence && (
          <motion.div className="space-y-8 pb-12">
            <HeroSection
              companyName={parsedIntelligence.companyName}
              description={parsedIntelligence.summary}
              lastUpdated={parsedIntelligence.lastUpdated}
            />

            {parsedIntelligence.metrics.length > 0 && (
              <MetricsGrid metrics={parsedIntelligence.metrics.slice(0, 4)} />
            )}

            <CompanyOverviewGrid description={parsedIntelligence.summary} />

            <FundingRoundsSection />

            {parsedIntelligence.metrics.length > 0 && (
              <StatisticsSection
                statistics={parsedIntelligence.metrics.map((m) => ({
                  label: m.label,
                  value: String(m.value),
                  isPublic: !String(m.value).toLowerCase().includes('not') && !!m.value,
                }))}
              />
            )}

            {parsedIntelligence.sections.some((s) => s.type === 'leadership') && (
              <LeadershipSection />
            )}

            {parsedIntelligence.sections.length > 0 && (
              <ProductMarketSection
                sections={parsedIntelligence.sections
                  .filter((s) => s.type !== 'leadership')
                  .map((s) => ({
                    title: s.title,
                    content: s.content,
                  }))}
              />
            )}

            {parsedIntelligence.timeline.length > 0 && (
              <TimelineSection
                events={parsedIntelligence.timeline.map((t) => ({
                  date: t.date,
                  title: t.title,
                  description: t.description,
                }))}
              />
            )}

            {result.citations && result.citations.length > 0 && (
              <SourcesAccordion citations={result.citations} />
            )}

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 }}
              className="text-center py-6"
            >
              <button
                onClick={() => {
                  setSearchInput('');
                  setResult(null);
                  setParsedIntelligence(null);
                  setError(null);
                  setHasSearched(false);
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md border border-border bg-background hover:bg-muted text-foreground text-sm font-medium transition-colors"
              >
                ← Search Another Company
              </button>
            </motion.div>
          </motion.div>
        )}

        {/* Empty State */}
        {!hasSearched && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.14 }}
            className="space-y-6"
          >
            <div className="rounded-xl border border-border bg-card p-6 md:p-8">
              <h3 className="text-lg font-semibold tracking-tight text-foreground mb-4">
                How it works
              </h3>
              <ul className="space-y-3">
                {[
                  {
                    title: 'Real-Time Research',
                    description:
                      'Get the latest news, funding updates, and market intelligence powered by Perplexity AI.',
                  },
                  {
                    title: 'Web Search Integration',
                    description:
                      'Access current information from across the web with cited sources.',
                  },
                  {
                    title: 'Company Profiles',
                    description:
                      'Understand key developments, leadership changes, and strategic positioning.',
                  },
                  {
                    title: 'Competitive Intelligence',
                    description: 'Compare companies and understand market dynamics in real time.',
                  },
                ].map((item, idx) => (
                  <li key={idx} className="flex gap-3">
                    <div className="flex-shrink-0 mt-0.5">
                      <div className="flex items-center justify-center h-6 w-6 rounded-md border border-border bg-muted/40 text-[var(--w-accent-ink)] text-xs font-mono tabular-nums font-semibold">
                        {idx + 1}
                      </div>
                    </div>
                    <div>
                      <p className="font-semibold text-sm text-foreground">{item.title}</p>
                      <p className="text-sm text-muted-foreground">{item.description}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {['OpenAI', 'Stripe', 'Figma', 'Anthropic'].map((company) => (
                <button
                  key={company}
                  onClick={() => setSearchInput(company)}
                  className="p-4 rounded-xl border border-border bg-card hover:border-[#ff6600]/40 hover:bg-muted/30 transition-colors text-left"
                >
                  <p className="text-xs text-muted-foreground">Try searching</p>
                  <p className="font-semibold text-foreground mt-0.5">{company}</p>
                </button>
              ))}
            </div>
          </motion.div>
        )}

        {/* Loading State */}
        {loading && <EnhancedLoadingState companyName={searchInput} />}
      </div>
    </div>
  );
}
