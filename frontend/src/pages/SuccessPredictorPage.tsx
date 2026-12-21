import { useState } from 'react';
import { motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import { PredictionForm } from '../components/gamification/PredictionForm';
import { ResultsCard } from '../components/gamification/ResultsCard';
import { MatchedCompanies } from '../components/gamification/MatchedCompanies';
import axios from 'axios';

interface SimilarPredictedCompany {
  id: string;
  name: string;
  slug?: string;
  batch?: string;
  team_size?: number;
  logo_url?: string;
  small_logo_url?: string;
  website?: string;
  similarity?: number;
  funding_total_usd?: number;
  valuation_usd?: number;
}

interface PredictionAchievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  xp_reward?: number;
}

interface PredictionFormData {
  idea_description: string;
  industry: string;
  market_type: string;
  location?: string;
  founder_info?: {
    count?: number;
    expertise?: string[];
    has_repeat_founder?: boolean;
    has_complementary_skills?: boolean;
  };
}

interface PredictionResult {
  prediction_id: string;
  idea_score: number;
  team_score?: number;
  market_score: number;
  combined_score: number;
  percentile: number;
  tier: string;
  similar_companies: SimilarPredictedCompany[];
  achievements: PredictionAchievement[];
  challenges: Array<Record<string, unknown>>;
  leaderboard_position: number;
}

export function SuccessPredictorPage() {
  const [result, setResult] = useState<PredictionResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePredictionSubmit = async (data: PredictionFormData) => {
    setIsLoading(true);
    setError(null);

    try {
      const apiUrl = import.meta.env.VITE_API_URL || '';
      const baseURL = apiUrl || window.location.origin;

      const response = await axios.post(`${baseURL}/api/gamified-predict`, {
        idea_description: data.idea_description,
        industry: data.industry,
        market_type: data.market_type,
        location: data.location,
        founder_info: data.founder_info,
        max_matches: 10,
      });

      setResult(response.data);
      setTimeout(() => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }, 100);
    } catch (err: unknown) {
      const axiosErr = axios.isAxiosError<{ detail?: string }>(err) ? err : null;
      const message =
        axiosErr?.response?.data?.detail ||
        (err instanceof Error ? err.message : null) ||
        'Failed to get prediction';
      setError(message);
      console.error('Prediction error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleShare = async () => {
    if (!result?.prediction_id) return;

    try {
      const apiUrl = import.meta.env.VITE_API_URL || '';
      const baseURL = apiUrl || window.location.origin;

      const response = await axios.post(`${baseURL}/api/predictions/${result.prediction_id}/share`, {
        is_public: true,
      });

      const shareUrl = response.data.share_url;
      const text = `I scored ${result.combined_score}/100 on the YC Success Predictor! Can you beat my score?`;

      if (navigator.share) {
        navigator.share({
          title: 'YC Success Predictor',
          text,
          url: shareUrl,
        });
      } else {
        const fullText = `${text}\n${shareUrl}`;
        navigator.clipboard.writeText(fullText);
        alert('Share link copied to clipboard!');
      }
    } catch (err) {
      console.error('Share error:', err);
      alert('Failed to share prediction');
    }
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
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2.5 rounded-xl border border-border bg-muted/40 text-[var(--w-accent-ink)]">
              <Sparkles className="h-5 w-5" />
            </div>
            <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-foreground">
              Startup Success Predictor
            </h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Get a data-driven prediction benchmarked across all startup sources
          </p>
        </motion.div>

        {!result ? (
          <>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-6 p-4 rounded-xl border border-destructive/30 bg-destructive/10 text-destructive text-sm"
              >
                {error}
              </motion.div>
            )}

            {/* Form */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08 }}
            >
              <PredictionForm onSubmit={handlePredictionSubmit} isLoading={isLoading} />
            </motion.div>

            {/* Info Section */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.16 }}
              className="mt-12 space-y-4"
            >
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                How it works
              </h2>
              <div className="grid sm:grid-cols-2 gap-3">
                {[
                  {
                    title: 'Data-Driven Matching',
                    description:
                      'Your idea is compared against startups across all sources using AI semantic similarity.',
                  },
                  {
                    title: 'Multi-Dimensional Scoring',
                    description:
                      'We evaluate idea quality, team profile, and market potential based on success patterns.',
                  },
                  {
                    title: 'Unlock Achievements',
                    description:
                      'Earn badges for strong markets, founder experience, and other success indicators.',
                  },
                  {
                    title: 'Compare Against Matches',
                    description:
                      'See the top similar companies and their market traction metrics.',
                  },
                ].map((box, idx) => (
                  <motion.div
                    key={box.title}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 + idx * 0.04 }}
                    className="p-4 rounded-xl border border-border bg-card"
                  >
                    <h3 className="font-semibold tracking-tight text-foreground text-sm">
                      {box.title}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                      {box.description}
                    </p>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          </>
        ) : (
          <>
            {/* Results */}
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
              <ResultsCard
                combined_score={result.combined_score}
                tier={result.tier}
                percentile={result.percentile}
                idea_score={result.idea_score}
                team_score={result.team_score}
                market_score={result.market_score}
                achievements={result.achievements}
                leaderboard_position={result.leaderboard_position}
                onShare={handleShare}
              />
            </motion.div>

            {/* Matched Companies */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08 }}
              className="mt-10"
            >
              <MatchedCompanies companies={result.similar_companies} />
            </motion.div>

            {/* Try Again */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.16 }}
              className="mt-10 text-center"
            >
              <button
                onClick={() => {
                  setResult(null);
                  setError(null);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex items-center justify-center rounded-md border border-border bg-background hover:bg-muted px-4 py-2 text-sm font-medium text-foreground transition-colors"
              >
                ← Try Another Idea
              </button>
            </motion.div>
          </>
        )}
      </div>
    </div>
  );
}
