import { motion, type HTMLMotionProps } from 'framer-motion';
import { forwardRef } from 'react';
import { cn } from '../../lib/utils';

interface HackerCardProps extends React.HTMLAttributes<HTMLElement> {
  /** Retained as an optional prop for caller compatibility; surface uses the unified ExploreYC border/accent system. */
  glowColor?: 'orange' | 'green' | 'blue' | 'purple';
  delay?: number;
  as?: 'div' | 'a' | 'button';
  href?: string;
}

export const HackerCard = forwardRef<HTMLElement, HackerCardProps>(
  ({ className, glowColor = 'orange', delay = 0, as = 'div', href, children, ...props }, ref) => {
    void glowColor;
    const sharedClass = cn(
      'group relative overflow-hidden rounded-xl border border-border bg-card',
      'transition-colors duration-200 hover:border-[#FF6600]/40',
      className
    );
    const motionProps = {
      initial: { opacity: 0, y: 8 },
      animate: { opacity: 1, y: 0 },
      transition: { duration: 0.25, delay, ease: [0.25, 0.46, 0.45, 0.94] as const },
      className: sharedClass,
    };

    if (as === 'a') {
      return (
        <motion.a ref={ref as React.Ref<HTMLAnchorElement>} href={href} {...motionProps} {...(props as HTMLMotionProps<'a'>)}>
          {children}
        </motion.a>
      );
    }
    if (as === 'button') {
      return (
        <motion.button ref={ref as React.Ref<HTMLButtonElement>} {...motionProps} {...(props as HTMLMotionProps<'button'>)}>
          {children}
        </motion.button>
      );
    }
    return (
      <motion.div ref={ref as React.Ref<HTMLDivElement>} {...motionProps} {...(props as HTMLMotionProps<'div'>)}>
        {children}
      </motion.div>
    );
  }
);

HackerCard.displayName = 'HackerCard';
