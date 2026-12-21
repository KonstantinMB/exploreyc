import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { Search, TrendingUp, Clock, Eye, Zap, Loader2, AlertCircle } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';

interface ResearchItem {
  id: number;
  query: string;
  query_type: string;
  response_data: Record<string, unknown>;
  view_count: number;
  search_count: number;
  created_at: string;
  updated_at: string;
}

export function ResearchHubPage() {
  const [sortBy, setSortBy] = useState<'recent' | 'popular'>('recent');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchInput), 500);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Fetch research history
  const { data: historyData, isLoading: historyLoading } = useQuery({
    queryKey: ['research-history', sortBy],
    queryFn: async () => {
      const apiUrl = import.meta.env.VITE_API_URL || '';
      const baseURL = apiUrl || window.location.origin;

      const response = await axios.get(`${baseURL}/api/research/history`, {
        params: { sort_by: sortBy, limit: 50 },
      });
      return response.data;
    },
    staleTime: 1000 * 60 * 60, // 1 hour
  });

  // Fetch search results if searching
  const { data: searchData, isLoading: searchLoading } = useQuery({
    queryKey: ['research-search', debouncedSearch],
    queryFn: async () => {
      if (!debouncedSearch.trim()) return null;

      const apiUrl = import.meta.env.VITE_API_URL || '';
      const baseURL = apiUrl || window.location.origin;

      const response = await axios.post(`${baseURL}/api/research/search`, {
        query: debouncedSearch,
      });
      return response.data;
    },
    enabled: !!debouncedSearch.trim(),
    staleTime: 1000 * 60 * 60, // 1 hour
  });

  // Fetch popular research
  const { data: popularData } = useQuery({
    queryKey: ['research-popular'],
    queryFn: async () => {
      const apiUrl = import.meta.env.VITE_API_URL || '';
      const baseURL = apiUrl || window.location.origin;

      const response = await axios.get(`${baseURL}/api/research/popular`, {
        params: { limit: 8 },
      });
      return response.data;
    },
    staleTime: 1000 * 60 * 60, // 1 hour
  });

  const displayData = debouncedSearch.trim() ? searchData : historyData;
  const isLoading = debouncedSearch.trim() ? searchLoading : historyLoading;

  return (
    <>
      <Helmet>
        <title>Research Hub - Explore Company Intelligence</title>
        <meta name="description" content="Explore AI research across thousands of startups. Discover what others are researching." />
      </Helmet>

      <div className="bg-background font-sans">
        <div className="container mx-auto px-4 py-10 md:py-12 max-w-5xl">
          {/* Breadcrumb */}
          <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-2 text-sm text-muted-foreground">
            <Link to="/research" className="hover:text-foreground transition-colors">
              Company Intelligence
            </Link>
            <span>/</span>
            <span className="text-foreground font-medium">Research Hub</span>
          </nav>

          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-10"
          >
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2.5 rounded-xl border border-border bg-muted/40 text-[var(--w-accent-ink)]">
                <Zap className="h-5 w-5" />
              </div>
              <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-foreground">
                Research Hub
              </h1>
            </div>
            <p className="text-sm text-muted-foreground">
              Explore research from all users. Discover trending companies and insights.
            </p>
          </motion.div>

          {/* Search Bar */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08 }}
            className="mb-8"
          >
            <div className="relative">
              <input
                type="text"
                placeholder="Search research by company name..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="w-full px-4 py-2.5 pr-11 rounded-md border border-border bg-background text-base placeholder:text-muted-foreground focus:outline-none focus:border-[#ff6600] focus:ring-2 focus:ring-[#ff6600]/20 transition-colors"
              />
              <Search className="absolute right-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            </div>
          </motion.div>

          {/* Popular Searches */}
          {!searchInput && popularData?.results && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12 }}
              className="mb-8"
            >
              <h3 className="text-sm font-semibold tracking-tight text-foreground mb-3 flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-[var(--w-accent-ink)]" />
                Trending Companies
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {popularData.results.slice(0, 8).map((item: ResearchItem) => (
                  <button
                    key={item.id}
                    onClick={() => setSearchInput(item.query)}
                    className="p-3 rounded-xl border border-border bg-card hover:border-[#ff6600]/40 hover:bg-muted/30 transition-colors text-left"
                  >
                    <p className="text-sm font-medium text-foreground truncate">
                      {item.query}
                    </p>
                    <p className="text-xs font-mono tabular-nums text-muted-foreground mt-1">
                      {item.view_count} views
                    </p>
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          {/* Sort Options */}
          {!searchInput && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.16 }}
              className="mb-6 flex gap-2"
            >
              <button
                onClick={() => setSortBy('recent')}
                className={`px-3.5 py-2 rounded-md text-sm transition-colors inline-flex items-center gap-1.5 ${
                  sortBy === 'recent'
                    ? 'bg-[#ff6600] text-black font-semibold hover:bg-[#ff8030]'
                    : 'border border-border bg-background hover:bg-muted font-medium text-foreground'
                }`}
              >
                <Clock className="h-3.5 w-3.5" />
                Recent
              </button>
              <button
                onClick={() => setSortBy('popular')}
                className={`px-3.5 py-2 rounded-md text-sm transition-colors inline-flex items-center gap-1.5 ${
                  sortBy === 'popular'
                    ? 'bg-[#ff6600] text-black font-semibold hover:bg-[#ff8030]'
                    : 'border border-border bg-background hover:bg-muted font-medium text-foreground'
                }`}
              >
                <TrendingUp className="h-3.5 w-3.5" />
                Popular
              </button>
            </motion.div>
          )}

          {/* Results */}
          {isLoading ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col items-center justify-center py-12"
            >
              <Loader2 className="h-8 w-8 animate-spin text-[var(--w-accent-ink)] mb-4" />
              <p className="text-sm text-muted-foreground">
                {debouncedSearch.trim() ? 'Searching…' : 'Loading research…'}
              </p>
            </motion.div>
          ) : !displayData?.results || displayData.results.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-xl border border-border bg-card text-center py-12 px-4"
            >
              <AlertCircle className="h-10 w-10 text-muted-foreground/50 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">
                {debouncedSearch.trim()
                  ? 'No research found matching your search'
                  : 'No research data available yet'}
              </p>
            </motion.div>
          ) : (
            <motion.div
              variants={{
                hidden: { opacity: 0 },
                show: { opacity: 1, transition: { staggerChildren: 0.04 } },
              }}
              initial="hidden"
              animate="show"
              className="space-y-3"
            >
              {displayData.results.map((item: ResearchItem) => (
                <motion.div
                  key={item.id}
                  variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0 } }}
                  className="group"
                >
                  <Link
                    to={`/research?q=${encodeURIComponent(item.query)}`}
                    className="block rounded-xl border border-border bg-card p-4 hover:border-[#ff6600]/40 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <h3 className="text-base md:text-lg font-semibold tracking-tight text-foreground group-hover:text-[var(--w-accent-ink)] transition-colors mb-2">
                          {item.query}
                        </h3>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                            <Eye className="h-3.5 w-3.5" />
                            {item.view_count}
                            <span className="font-sans">views</span>
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                            <Clock className="h-3.5 w-3.5" />
                            {new Date(item.updated_at).toLocaleDateString()}
                          </span>
                          <span className="inline-block px-2 py-0.5 rounded-md border border-border bg-muted/40 text-xs text-foreground">
                            {item.query_type}
                          </span>
                        </div>
                      </div>
                      <div className="flex-shrink-0 text-right">
                        <div className="text-xl font-semibold font-mono tabular-nums text-[var(--w-accent-ink)]">
                          {item.view_count}
                        </div>
                        <div className="text-xs text-muted-foreground">views</div>
                      </div>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </motion.div>
          )}

          {/* CTA */}
          {!debouncedSearch.trim() && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 }}
              className="mt-12 text-center"
            >
              <Link
                to="/research"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#ff6600] text-black font-semibold hover:bg-[#ff8030] transition-colors"
              >
                <Zap className="h-4 w-4" />
                Contribute Your Own Research
              </Link>
            </motion.div>
          )}
        </div>
      </div>
    </>
  );
}
