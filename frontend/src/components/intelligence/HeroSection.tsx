import { motion } from 'framer-motion';
import { Calendar, Dot } from 'lucide-react';

interface HeroSectionProps {
  companyName: string;
  description: string;
  lastUpdated: string;
  industry?: string;
  founded?: string;
  locations?: string[];
  ycBatch?: string;
}

export function HeroSection({
  companyName,
  description,
  lastUpdated,
  industry,
  founded,
  locations,
  ycBatch,
}: HeroSectionProps) {
  const formattedDate = new Date(lastUpdated).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  // Extract first sentence as tagline
  const tagline = description.split(/[.!?]/)[0] + '.';

  // Get company initial for avatar
  const initial = companyName.charAt(0).toUpperCase();

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
      className="mb-10 font-sans"
    >
      <div className="rounded-xl border border-border bg-card px-6 py-8 md:px-10 md:py-10">
        <div className="max-w-5xl">
          <div className="flex items-start gap-5 mb-6">
            <div className="flex-shrink-0 w-16 h-16 md:w-20 md:h-20 rounded-xl border border-border bg-muted/40 flex items-center justify-center">
              <span className="text-3xl md:text-4xl font-semibold text-[var(--w-accent-ink)]">
                {initial}
              </span>
            </div>

            <div className="flex-1 min-w-0">
              <h1 className="text-3xl md:text-4xl font-semibold text-foreground mb-2 tracking-tight leading-tight">
                {companyName}
              </h1>
              <p className="text-muted-foreground text-base md:text-lg leading-relaxed max-w-3xl">
                {tagline}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 mb-6">
            {ycBatch && (
              <span className="px-2.5 py-1 rounded-md border border-border bg-muted/40 text-[var(--w-accent-ink)] text-xs font-mono font-medium">
                {ycBatch}
              </span>
            )}
            {industry && (
              <span className="px-2.5 py-1 rounded-md border border-border bg-muted/40 text-foreground text-xs font-medium">
                {industry}
              </span>
            )}
            {locations && locations.length > 0 && (
              <span className="px-2.5 py-1 rounded-md border border-border bg-muted/40 text-muted-foreground text-xs font-medium">
                {locations[0]}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-muted-foreground text-xs font-mono tabular-nums">
            <div className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              <span>Founded {founded}</span>
            </div>
            <Dot className="w-3 h-3 opacity-50" />
            <span>Research updated {formattedDate}</span>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
