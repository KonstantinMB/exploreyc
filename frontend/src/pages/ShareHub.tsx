import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Share2, Trophy, Map, CreditCard, Sparkles, ArrowRight } from 'lucide-react';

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

export function ShareHub() {
  const features = [
    {
      icon: Sparkles,
      title: 'YC Portfolio Wrapped',
      description: 'Annual and quarterly insights. Total funding, unicorns, biggest rounds, industry trends.',
      href: '/share/wrapped/2024',
      badge: 'Coming Soon',
      available: false,
    },
    {
      icon: Trophy,
      title: 'Funding Leaderboards',
      description: 'Top 10 most funded companies, unicorn tracker, industry leaders, biggest rounds.',
      href: '/share/leaderboard',
      badge: 'Coming Soon',
      available: false,
    },
    {
      icon: Map,
      title: 'Map Snapshots',
      description: 'Geographic distribution by batch, hiring hotspots, industry heatmaps.',
      href: '/share/map',
      badge: 'Coming Soon',
      available: false,
    },
    {
      icon: CreditCard,
      title: 'Company Trading Cards',
      description: 'Shareable cards for every startup in the database. Share yours or discover others.',
      href: '/share/company',
      badge: 'New',
      available: true,
    },
  ];

  return (
    <div className="bg-background font-sans">
      <div className="container mx-auto px-4 py-12 md:py-16">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="mb-14 text-center"
        >
          <div className="flex items-center justify-center mb-4">
            <div className="p-3 rounded-xl border border-border bg-muted/40 text-[var(--w-accent-ink)]">
              <Share2 className="h-7 w-7" />
            </div>
          </div>
          <h1 className="text-3xl md:text-5xl font-semibold tracking-tight text-foreground mb-4">
            Share Center
          </h1>
          <p className="text-base md:text-lg text-muted-foreground max-w-2xl mx-auto">
            Create shareable visuals for social media, optimized for X, LinkedIn, and Reddit.
          </p>
        </motion.div>

        {/* Feature Grid */}
        <motion.div
          variants={container}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-5xl mx-auto mb-16"
        >
          {features.map((feature, index) => {
            const Icon = feature.icon;
            const isAvailable = feature.available;

            return (
              <motion.div key={index} variants={item}>
                {isAvailable ? (
                  <Link to={feature.href} className="group block h-full">
                    <div className="rounded-xl border border-border bg-card p-6 h-full transition-colors hover:border-[#ff6600]/40">
                      <div className="flex items-start gap-4">
                        <div className="p-3 rounded-xl border border-border bg-muted/40 text-[var(--w-accent-ink)]">
                          <Icon className="h-6 w-6" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-2">
                            <h3 className="font-semibold tracking-tight text-lg text-foreground group-hover:text-[var(--w-accent-ink)] transition-colors">
                              {feature.title}
                            </h3>
                            {feature.badge && (
                              <span className="px-2 py-0.5 text-xs font-mono rounded-md border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                                {feature.badge}
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground mb-4">{feature.description}</p>
                          <div className="flex items-center gap-1 text-xs font-medium text-[var(--w-accent-ink)]">
                            Create
                            <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
                          </div>
                        </div>
                      </div>
                    </div>
                  </Link>
                ) : (
                  <div
                    className="block h-full cursor-not-allowed select-none"
                    title="Coming soon"
                  >
                    <div className="rounded-xl border border-border bg-muted/20 p-6 h-full opacity-60">
                      <div className="flex items-start gap-4">
                        <div className="p-3 rounded-xl border border-border bg-muted/40 text-muted-foreground">
                          <Icon className="h-6 w-6" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-2">
                            <h3 className="font-semibold tracking-tight text-lg text-muted-foreground">
                              {feature.title}
                            </h3>
                            <span className="px-2 py-0.5 text-xs font-mono rounded-md border border-border bg-muted/40 text-muted-foreground">
                              {feature.badge}
                            </span>
                          </div>
                          <p className="text-sm text-muted-foreground">{feature.description}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>
            );
          })}
        </motion.div>

        {/* How it Works */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="max-w-3xl mx-auto"
        >
          <h2 className="text-2xl font-semibold tracking-tight text-foreground mb-6">
            How it works
          </h2>
          <div className="space-y-3">
            {[
              { step: '1', text: 'Choose your content type (wrapped, leaderboard, map, or company card)' },
              { step: '2', text: 'Customize filters and options to create your shareable card' },
              { step: '3', text: 'Download high-quality PNG or share directly to X / LinkedIn' },
              { step: '4', text: 'Drive traffic back to ExploreYC and grow your audience' },
            ].map((stepItem, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, x: -12 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.06 }}
                className="flex items-center gap-4 p-4 rounded-xl border border-border bg-card"
              >
                <div className="flex-shrink-0 w-8 h-8 rounded-md border border-border bg-muted/40 text-[var(--w-accent-ink)] flex items-center justify-center font-mono tabular-nums font-semibold text-sm">
                  {stepItem.step}
                </div>
                <p className="text-sm text-foreground">{stepItem.text}</p>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* CTA Section */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="mt-12 text-center"
        >
          <div className="rounded-xl border border-border bg-card p-8 max-w-2xl mx-auto">
            <h3 className="text-2xl font-semibold tracking-tight text-foreground mb-3">
              Ready to share?
            </h3>
            <p className="text-muted-foreground mb-6 text-sm md:text-base">
              Start creating shareable content that showcases YC&apos;s portfolio.
            </p>
            <Link
              to="/share/company"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#ff6600] text-black font-semibold hover:bg-[#ff8030] transition-colors"
            >
              Create Company Card
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
