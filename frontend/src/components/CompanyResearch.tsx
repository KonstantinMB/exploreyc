import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Zap, Loader2, AlertCircle, ExternalLink, ChevronDown } from 'lucide-react';
import axios from 'axios';
import { Markdown } from './ui/Markdown';

interface CompanyResearchProps {
  companyName: string;
}

interface CompanyResearchData {
  research?: string;
  citations?: string[];
  timestamp: string;
  model?: string;
}

export function CompanyResearch({ companyName }: CompanyResearchProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [research, setResearch] = useState<CompanyResearchData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLoadResearch = async () => {
    if (research) {
      setIsExpanded(!isExpanded);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const apiUrl = import.meta.env.VITE_API_URL || '';
      const baseURL = apiUrl || window.location.origin;

      const response = await axios.post<CompanyResearchData>(`${baseURL}/api/research/company`, {
        company_name: companyName,
      });

      setResearch(response.data);
      setIsExpanded(true);
    } catch (err: unknown) {
      const axiosErr = axios.isAxiosError<{ detail?: string }>(err) ? err : null;
      const message =
        axiosErr?.response?.data?.detail ||
        (err instanceof Error ? err.message : null) ||
        'Failed to load research';
      setError(message);
      console.error('Research error:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.1 }}
      className="rounded-xl border border-border bg-card p-6"
    >
      {/* Header */}
      <button
        onClick={handleLoadResearch}
        disabled={loading}
        className="w-full flex items-center justify-between hover:opacity-80 transition-opacity disabled:opacity-60"
      >
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg border border-border bg-muted/40">
            <Zap className="h-5 w-5 text-[var(--w-accent-ink)]" />
          </div>
          <div className="text-left">
            <h3 className="font-semibold tracking-tight text-lg text-foreground flex items-center gap-2">
              Company Intelligence
              <span className="text-[11px] border border-border bg-muted/40 text-muted-foreground px-2 py-0.5 rounded-md font-mono">
                BETA
              </span>
            </h3>
            <p className="text-sm text-muted-foreground">
              {research ? 'Real-time research loaded' : 'Powered by Perplexity AI'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {loading && <Loader2 className="h-4 w-4 animate-spin text-[var(--w-accent-ink)]" />}
          <ChevronDown
            className={`h-5 w-5 text-muted-foreground transition-transform ${
              isExpanded ? 'rotate-180' : ''
            }`}
          />
        </div>
      </button>

      {/* Content */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3 }}
            className="mt-4 border-t border-border pt-4"
          >
            {error ? (
              <div className="flex items-start gap-3 p-4 rounded-lg bg-destructive/10 border border-destructive/30">
                <AlertCircle className="h-5 w-5 text-destructive flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-destructive">Research Unavailable</p>
                  <p className="text-sm text-destructive/80">{error}</p>
                </div>
              </div>
            ) : research ? (
              <div className="space-y-4">
                {/* Research Content */}
                <div className="space-y-3">
                  <h4 className="font-semibold text-sm text-foreground">Latest Updates</h4>
                  <Markdown>{research.research || ''}</Markdown>
                </div>

                {/* Citations */}
                {research.citations && research.citations.length > 0 && (
                  <div className="border-t border-border pt-3">
                    <h4 className="font-semibold text-sm text-muted-foreground mb-2">Sources</h4>
                    <div className="space-y-1">
                      {research.citations.slice(0, 5).map((citation: string, idx: number) => (
                        <a
                          key={idx}
                          href={citation}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-2 text-xs text-[var(--w-accent-ink)] hover:underline group"
                        >
                          <ExternalLink className="h-3 w-3 flex-shrink-0" />
                          <span className="truncate">{citation}</span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {/* Metadata */}
                <div className="border-t border-border pt-3">
                  <p className="text-xs text-muted-foreground font-mono">
                    Updated: {new Date(research.timestamp).toLocaleDateString()} via {research.model}
                  </p>
                </div>
              </div>
            ) : null}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Action State */}
      {!research && !isExpanded && (
        <div className="mt-4 pt-4 border-t border-border">
          <p className="text-sm text-muted-foreground mb-3">
            Get real-time news, funding updates, and market intelligence for this company.
          </p>
          <button
            onClick={handleLoadResearch}
            disabled={loading}
            className="w-full px-4 py-2.5 bg-[#ff6600] hover:bg-[#ff8030] disabled:opacity-50 text-black rounded-md font-semibold text-sm transition-colors flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading Research...
              </>
            ) : (
              <>
                <Zap className="h-4 w-4" />
                Load Company Intelligence
              </>
            )}
          </button>
        </div>
      )}
    </motion.div>
  );
}
