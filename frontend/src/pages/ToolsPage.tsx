import { Link } from 'react-router-dom';
import { ArrowRight, Check, Sparkles, TrendingUp, Flame, SearchCheck, Gift } from 'lucide-react';
import { motion } from 'framer-motion';
import { useApp } from '../contexts/AppContext';
import { AcceleratorBanner } from '../components/AcceleratorBanner';
import { getSecondMostRecentBatch, batchToShortFormat } from '../lib/batchUtils';

export function ToolsPage() {
  const { stats } = useApp();

  // Get second-most recent batch (latest may not have started yet, e.g. Summer 2026 vs Spring 2026)
  const wrappedBatch = getSecondMostRecentBatch(stats?.by_batch);

  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.08, delayChildren: 0.1 },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 12 },
    show: { opacity: 1, y: 0 },
  };

  return (
    <div className="bg-background font-sans">
      <div className="container mx-auto px-4 py-12 md:py-16">
        {/* Hero Header */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center max-w-3xl mx-auto mb-14"
        >
          <h1 className="text-3xl md:text-5xl font-semibold tracking-tight text-foreground mb-4 [text-wrap:balance]">
            Build smarter with startup data
          </h1>
          <p className="text-base md:text-lg text-muted-foreground max-w-2xl mx-auto">
            Free tools built on multi-source startup intelligence from Y Combinator, a16z, Antler, Speedrun, 20VC, Product Hunt, and Hacker News.
          </p>
        </motion.div>

        {/* Tools Grid */}
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="show"
          className="grid sm:grid-cols-2 gap-6 max-w-5xl mx-auto mb-12"
        >
          {/* Idea Validator */}
          <motion.div variants={itemVariants}>
            <Link to="/validator" className="block group h-full">
              <div className="h-full rounded-xl border border-border bg-card p-6 md:p-8 transition-colors hover:border-[#ff6600]/40">
                <div className="flex flex-col h-full">
                  <div className="flex items-start justify-between mb-6">
                    <div className="w-12 h-12 rounded-xl border border-border bg-muted/40 flex items-center justify-center text-[var(--w-accent-ink)]">
                      <SearchCheck className="w-6 h-6" />
                    </div>
                    <span className="px-2.5 py-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs font-mono tabular-nums font-medium">
                      LIVE
                    </span>
                  </div>

                  <h3 className="text-xl font-semibold tracking-tight text-foreground mb-2 group-hover:text-[var(--w-accent-ink)] transition-colors">
                    Idea Validator
                  </h3>
                  <p className="text-sm text-muted-foreground mb-6 leading-relaxed">
                    Check if your startup idea already exists across thousands of indexed companies. Get instant feedback on market crowding.
                  </p>

                  <div className="space-y-2.5 mb-6 flex-1">
                    <div className="flex items-center gap-2.5">
                      <div className="w-5 h-5 rounded-md bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      </div>
                      <span className="text-sm text-foreground">Search across all startup sources</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <div className="w-5 h-5 rounded-md bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      </div>
                      <span className="text-sm text-foreground">Industry breakdown &amp; analysis</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <div className="w-5 h-5 rounded-md bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      </div>
                      <span className="text-sm text-foreground">Green light / Crowded indicator</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t border-border">
                    <span className="text-sm font-medium text-[var(--w-accent-ink)]">
                      Try it free
                    </span>
                    <ArrowRight className="w-4 h-4 text-[var(--w-accent-ink)] group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </div>
            </Link>
          </motion.div>

          {/* Batch Wrapped */}
          {wrappedBatch && (
            <motion.div variants={itemVariants}>
              <Link to={`/batch/${batchToShortFormat(wrappedBatch.name)}/wrapped`} className="block group h-full">
                <div className="h-full rounded-xl border border-border bg-card p-6 md:p-8 transition-colors hover:border-[#ff6600]/40">
                  <div className="flex flex-col h-full">
                    <div className="flex items-start justify-between mb-6">
                      <div className="w-12 h-12 rounded-xl border border-border bg-muted/40 flex items-center justify-center text-[var(--w-accent-ink)]">
                        <Gift className="w-6 h-6" />
                      </div>
                      <span className="px-2.5 py-1 rounded-md border border-border bg-muted/40 text-[var(--w-accent-ink)] text-xs font-mono tabular-nums font-medium inline-flex items-center gap-1">
                        <Sparkles className="w-3 h-3" />
                        NEW
                      </span>
                    </div>

                    <h3 className="text-xl font-semibold tracking-tight text-foreground mb-2 group-hover:text-[var(--w-accent-ink)] transition-colors">
                      Batch Wrapped
                    </h3>
                    <p className="text-sm text-muted-foreground mb-6 leading-relaxed">
                      Shareable stats for YC batches. Visual infographics showcasing {wrappedBatch.name}&apos;s highlights.
                    </p>

                    <div className="space-y-2.5 mb-6 flex-1">
                      <div className="flex items-center gap-2.5">
                        <div className="w-5 h-5 rounded-md bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        </div>
                        <span className="text-sm text-foreground">Visual batch infographics</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <div className="w-5 h-5 rounded-md bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        </div>
                        <span className="text-sm text-foreground">Top industries &amp; locations</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <div className="w-5 h-5 rounded-md bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        </div>
                        <span className="text-sm text-foreground">Share on X / Twitter instantly</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-4 border-t border-border">
                      <span className="text-sm font-medium text-[var(--w-accent-ink)]">
                        View Wrapped
                      </span>
                      <ArrowRight className="w-4 h-4 text-[var(--w-accent-ink)] group-hover:translate-x-1 transition-transform" />
                    </div>
                  </div>
                </div>
              </Link>
            </motion.div>
          )}

          {/* Success Predictor */}
          <motion.div variants={itemVariants}>
            <Link to="/success-predictor" className="block group h-full">
              <div className="h-full rounded-xl border border-border bg-card p-6 md:p-8 transition-colors hover:border-[#ff6600]/40">
                <div className="flex flex-col h-full">
                  <div className="flex items-start justify-between mb-6">
                    <div className="w-12 h-12 rounded-xl border border-border bg-muted/40 flex items-center justify-center text-[var(--w-accent-ink)]">
                      <Sparkles className="w-6 h-6" />
                    </div>
                    <span className="px-2.5 py-1 rounded-md border border-border bg-muted/40 text-muted-foreground text-xs font-mono tabular-nums font-medium inline-flex items-center gap-1">
                      <Flame className="w-3 h-3 text-[var(--w-accent-ink)]" />
                      BETA
                    </span>
                  </div>

                  <h3 className="text-xl font-semibold tracking-tight text-foreground mb-2 group-hover:text-[var(--w-accent-ink)] transition-colors">
                    Success Predictor
                  </h3>
                  <p className="text-sm text-muted-foreground mb-6 leading-relaxed">
                    AI-powered startup success predictions. Get scored against the full startup database and unlock achievements.
                  </p>

                  <div className="space-y-2.5 mb-6 flex-1">
                    <div className="flex items-center gap-2.5">
                      <div className="w-5 h-5 rounded-md bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      </div>
                      <span className="text-sm text-foreground">Multi-dimensional scoring</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <div className="w-5 h-5 rounded-md bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      </div>
                      <span className="text-sm text-foreground">Find similar companies</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <div className="w-5 h-5 rounded-md bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      </div>
                      <span className="text-sm text-foreground">Share &amp; compare predictions</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t border-border">
                    <span className="text-sm font-medium text-[var(--w-accent-ink)]">
                      Try it out
                    </span>
                    <ArrowRight className="w-4 h-4 text-[var(--w-accent-ink)] group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </div>
            </Link>
          </motion.div>

          {/* Fundraising Tracker */}
          <motion.div variants={itemVariants}>
            <Link to="/funding" className="block group h-full">
              <div className="h-full rounded-xl border border-border bg-card p-6 md:p-8 transition-colors hover:border-[#ff6600]/40">
                <div className="flex flex-col h-full">
                  <div className="flex items-start justify-between mb-6">
                    <div className="w-12 h-12 rounded-xl border border-border bg-muted/40 flex items-center justify-center text-[var(--w-accent-ink)]">
                      <TrendingUp className="w-6 h-6" />
                    </div>
                    <span className="px-2.5 py-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs font-mono tabular-nums font-medium inline-flex items-center gap-1">
                      <TrendingUp className="w-3 h-3" />
                      HOT
                    </span>
                  </div>

                  <h3 className="text-xl font-semibold tracking-tight text-foreground mb-2 group-hover:text-[var(--w-accent-ink)] transition-colors">
                    Funding Tracker
                  </h3>
                  <p className="text-sm text-muted-foreground mb-6 leading-relaxed">
                    Interactive funding leaderboard with timeline charts. Track billions raised across top funded startups.
                  </p>

                  <div className="space-y-2.5 mb-6 flex-1">
                    <div className="flex items-center gap-2.5">
                      <div className="w-5 h-5 rounded-md bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      </div>
                      <span className="text-sm text-foreground">Real funding amounts &amp; stages</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <div className="w-5 h-5 rounded-md bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      </div>
                      <span className="text-sm text-foreground">Dynamic timeline visualization</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <div className="w-5 h-5 rounded-md bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      </div>
                      <span className="text-sm text-foreground">Top funded companies ranked</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t border-border">
                    <span className="text-sm font-medium text-[var(--w-accent-ink)]">
                      Explore data
                    </span>
                    <ArrowRight className="w-4 h-4 text-[var(--w-accent-ink)] group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </div>
            </Link>
          </motion.div>
        </motion.div>

        {/* Stats Section */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.15 }}
          className="max-w-5xl mx-auto mt-12"
        >
          <div className="grid md:grid-cols-3 gap-6">
            <div className="text-center p-6 rounded-xl border border-border bg-card">
              <div className="text-3xl md:text-4xl font-semibold font-mono tabular-nums text-[var(--w-accent-ink)] mb-1.5">
                5,000+
              </div>
              <div className="text-sm text-muted-foreground">
                YC Companies Analyzed
              </div>
            </div>
            <div className="text-center p-6 rounded-xl border border-border bg-card">
              <div className="text-3xl md:text-4xl font-semibold font-mono tabular-nums text-foreground mb-1.5">
                $140B+
              </div>
              <div className="text-sm text-muted-foreground">
                Total Funding Tracked
              </div>
            </div>
            <div className="text-center p-6 rounded-xl border border-border bg-card">
              <div className="text-3xl md:text-4xl font-semibold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mb-1.5">
                100%
              </div>
              <div className="text-sm text-muted-foreground">
                Free Forever
              </div>
            </div>
          </div>
        </motion.div>

        {/* Active Accelerator Applications */}
        <div className="max-w-5xl mx-auto mt-10">
          <AcceleratorBanner />
        </div>

        {/* CTA Footer */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.2 }}
          className="max-w-3xl mx-auto mt-12 text-center"
        >
          <div className="rounded-xl border border-border bg-card p-8 md:p-10">
            <h2 className="text-2xl md:text-3xl font-semibold tracking-tight text-foreground mb-3">
              Start building today
            </h2>
            <p className="text-muted-foreground mb-6 max-w-xl mx-auto text-sm md:text-base">
              All tools are completely free and built on real multi-source startup data. No signup required.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link
                to="/validator"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-[#ff6600] text-black font-semibold hover:bg-[#ff8030] transition-colors"
              >
                Validate Your Idea
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/funding"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md border border-border bg-background hover:bg-muted font-medium text-foreground transition-colors"
              >
                Explore Funding Data
              </Link>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
