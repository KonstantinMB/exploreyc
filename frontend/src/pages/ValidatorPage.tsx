import { motion } from 'framer-motion';
import { Lightbulb } from 'lucide-react';
import { IdeaValidator } from '../components/IdeaValidator';

export function ValidatorPage() {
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
              <Lightbulb className="h-5 w-5" />
            </div>
            <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-foreground">
              Startup Idea Validator
            </h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Check if your idea already exists across all indexed startup sources
          </p>
        </motion.div>

        {/* Validator */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.08 }}
        >
          <IdeaValidator />
        </motion.div>
      </div>
    </div>
  );
}
