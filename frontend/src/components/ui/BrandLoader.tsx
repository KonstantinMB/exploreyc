import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useQuery } from '@tanstack/react-query'
import { apiClient } from '../../lib/api'

/**
 * Branded loading state for searches and page loads: the ExploreYC globe mark
 * spinning on its axis, a scan line, and a rotating founder quote.
 * Quotes are well-documented and attributed; keep it that way when adding more.
 */
const FOUNDER_QUOTES = [
  { text: 'Make something people want.', who: 'Paul Graham', company: 'Y Combinator' },
  { text: "If you are not embarrassed by the first version of your product, you've launched too late.", who: 'Reid Hoffman', company: 'LinkedIn' },
  { text: 'Do things that don’t scale.', who: 'Paul Graham', company: 'Y Combinator' },
  { text: 'Your most unhappy customers are your greatest source of learning.', who: 'Bill Gates', company: 'Microsoft' },
  { text: 'Fall in love with the problem, not the solution.', who: 'Uri Levine', company: 'Waze' },
  { text: "It's not about ideas. It's about making ideas happen.", who: 'Scott Belsky', company: 'Behance' },
  { text: "If you double the number of experiments you do per year, you're going to double your inventiveness.", who: 'Jeff Bezos', company: 'Amazon' },
  { text: "The biggest risk is not taking any risk.", who: 'Mark Zuckerberg', company: 'Facebook' },
  { text: "Don't worry about failure; you only have to be right once.", who: 'Drew Houston', company: 'Dropbox' },
  { text: 'When something is important enough, you do it even if the odds are not in your favor.', who: 'Elon Musk', company: 'SpaceX' },
]

function SpinningMark({ size }: { size: number }) {
  const reduce = useReducedMotion()
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <motion.span
        aria-hidden
        className="absolute inset-0 rounded-[26%] bg-[#ff6600]/25"
        animate={reduce ? undefined : { scale: [1, 1.35], opacity: [0.6, 0] }}
        transition={{ duration: 1.6, repeat: Infinity, ease: 'easeOut' }}
      />
      <svg viewBox="0 0 40 40" width={size} height={size} className="relative" aria-hidden>
        <rect width="40" height="40" rx="9" fill="#ff6600" />
        <motion.g
          stroke="#19150f"
          strokeWidth="2.3"
          fill="none"
          style={{ originX: '20px', originY: '20px' }}
          animate={reduce ? undefined : { rotate: [-25, 335] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: 'linear' }}
        >
          <circle cx="20" cy="20" r="13.8" />
          <motion.ellipse
            cx="20" cy="20" ry="13.8"
            animate={reduce ? { rx: 6 } : { rx: [6, 13.8, 6, 1, 6] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
          />
          <path d="M6 20h28" />
        </motion.g>
        <motion.circle
          r="4.3" fill="#fff" stroke="#19150f" strokeWidth="2"
          animate={reduce ? { cx: 30.3, cy: 15.2 } : { cx: [30.3, 20, 9.7, 20, 30.3], cy: [15.2, 6.2, 24.8, 33.8, 15.2] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: 'linear' }}
        />
      </svg>
    </div>
  )
}

export function BrandLoader({
  label,
  compact = false,
  className = '',
}: {
  /** e.g. "Searching startups". The live count is appended when known. */
  label?: string
  /** One-line inline version for tight spaces (command palette, small panels). */
  compact?: boolean
  className?: string
}) {
  const reduce = useReducedMotion()
  const [i, setI] = useState(() => Math.floor(Math.random() * FOUNDER_QUOTES.length))
  const { data: stats } = useQuery({
    queryKey: ['stats'],
    queryFn: () => apiClient.getStats().then((r) => r.data),
    staleTime: 5 * 60_000,
  })
  useEffect(() => {
    if (compact || reduce) return
    const t = window.setInterval(() => setI((n) => (n + 1) % FOUNDER_QUOTES.length), 4200)
    return () => window.clearInterval(t)
  }, [compact, reduce])

  const total = stats?.total_all_companies
  const text = `${label ?? 'Searching startups'}${total ? ` · ${total.toLocaleString('en-US')} indexed` : ''}`
  const quote = FOUNDER_QUOTES[i]

  if (compact) {
    return (
      <div role="status" className={`flex items-center gap-2.5 text-sm text-muted-foreground ${className}`}>
        <SpinningMark size={20} />
        <span>{text}…</span>
      </div>
    )
  }

  return (
    <div role="status" aria-live="polite" className={`flex flex-col items-center px-6 py-12 text-center ${className}`}>
      <SpinningMark size={56} />
      <div className="mt-5 flex items-center gap-2 font-mono text-xs font-medium text-foreground">
        <span>{text}</span>
        <span className="inline-flex gap-0.5" aria-hidden>
          {[0, 1, 2].map((d) => (
            <motion.span
              key={d}
              className="h-1 w-1 rounded-full bg-[#ff6600]"
              animate={reduce ? undefined : { opacity: [0.2, 1, 0.2] }}
              transition={{ duration: 1, repeat: Infinity, delay: d * 0.18 }}
            />
          ))}
        </span>
      </div>
      <div className="relative mt-4 h-0.5 w-56 overflow-hidden rounded-full bg-muted" aria-hidden>
        <motion.span
          className="absolute inset-y-0 w-1/3 rounded-full bg-gradient-to-r from-transparent via-[#ff6600] to-transparent"
          animate={reduce ? undefined : { left: ['-35%', '100%'] }}
          transition={{ duration: 1.3, repeat: Infinity, ease: 'easeInOut' }}
        />
      </div>
      <div className="mt-7 min-h-[4.5rem] max-w-md">
        <AnimatePresence mode="wait">
          <motion.figure
            key={i}
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: 0.35 }}
          >
            <blockquote className="text-base leading-snug text-foreground sm:text-lg">“{quote.text}”</blockquote>
            <figcaption className="mt-2 text-xs text-muted-foreground">
              {quote.who} · <span className="text-[var(--w-accent-ink)]">{quote.company}</span>
            </figcaption>
          </motion.figure>
        </AnimatePresence>
      </div>
    </div>
  )
}
