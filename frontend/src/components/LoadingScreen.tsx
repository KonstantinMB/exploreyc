import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Logo } from './ui/Logo';

const LOADING_TIPS = [
  'Discovering startups across YC, Hacker News, Product Hunt & a16z...',
  'Mapping companies across the globe...',
  'Indexing industries and hiring status...',
  'Building your explorer view...',
  'Almost there...',
];

interface LoadingScreenProps {
  message?: string;
  progress?: number;
  total?: number;
}

export function LoadingScreen({ message, progress = 0, total = 0 }: LoadingScreenProps) {
  const [tipIndex, setTipIndex] = useState(0);
  const showProgress = total > 0 && progress > 0;

  useEffect(() => {
    const interval = setInterval(() => {
      setTipIndex((i) => (i + 1) % LOADING_TIPS.length);
    }, 2500);
    return () => clearInterval(interval);
  }, []);

  const displayMessage = message || LOADING_TIPS[tipIndex];
  const progressPct = showProgress ? Math.min(100, (progress / total) * 100) : 0;

  return (
    <motion.div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background text-foreground font-sans overflow-hidden"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <div className="relative z-10 flex flex-col items-center px-6">
        <div className="mb-6 flex flex-col items-center">
          <Logo size={56} />
          <p className="mt-3 text-base font-semibold tracking-tight text-foreground">
            ExploreYC
          </p>
        </div>

        <div className="relative h-8 w-8 mb-5">
          <div className="absolute inset-0 rounded-full border-2 border-border" />
          <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-[#ff6600] animate-spin" />
        </div>

        <AnimatePresence mode="wait">
          <motion.p
            key={tipIndex}
            className="text-sm text-muted-foreground text-center max-w-xs min-h-[2.5rem] flex items-center justify-center"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.25 }}
          >
            {displayMessage}
          </motion.p>
        </AnimatePresence>

        {showProgress && (
          <div className="mt-4 w-64">
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-[#ff6600] rounded-full transition-all duration-300 ease-out"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}
