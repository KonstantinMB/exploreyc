// Shared field styling for the World's form controls.
//
// Lived in `claim/styles.ts` until the claim wizard was deleted; it moved up a
// level because the two things that still use it — <StakeModal> and
// <CountryPicker> — are not part of any wizard.
//
// The primitives in ../ui.tsx cover buttons, cards, headings, chips and
// numerals. Form controls are the gap: `<input>`, `<textarea>` and `<select>`
// do NOT inherit the page font, so the face has to be set on them explicitly.
//
// Everything here is the PLATFORM's vocabulary, matching the batch <select> on
// /founders/leaderboard: a hairline `border-border` box on `bg-background/50`,
// `rounded-sm`, monospace, orange on focus.
//
// Rules encoded here so no call site has to remember them:
//   - Monospace, like the rest of ExploreYC. Figures additionally get
//     `tabular-nums` so a stake does not shuffle as you type it.
//   - Errors are the accent, never a second hue. They are always paired with an
//     icon and a word, so colour is never the only signal (SC 1.4.1).
//   - Every control is at least 44px tall — a real touch target.
//   - Focus comes from `world-focus`, the platform's orange ring.

import type { CSSProperties } from 'react'
import { cn } from '../../lib/utils'
import { formatDollars } from './constants'

/** The platform sans face. Form controls need it applied explicitly. */
export const SANS: CSSProperties = {
  fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif",
}

/** Tabular numerals — money and other figures only. */
export const TABULAR: CSSProperties = {
  fontFamily: "'IBM Plex Mono', 'JetBrains Mono', ui-monospace, monospace",
  fontVariantNumeric: 'tabular-nums',
  fontFeatureSettings: '"tnum" 1',
}

/** Small label above a control. */
export const LABEL = 'text-sm font-semibold leading-tight text-foreground'

/** Muted helper text under a control. */
export const HINT = 'text-xs leading-snug text-muted-foreground'

/** Small label over a block ("One-time payment (USD)"). */
export const SECTION_LABEL =
  'text-xs font-semibold text-muted-foreground'

/**
 * Error text. Accent-coloured (the only hue in the system) and always rendered
 * next to an AlertCircle, so it does not depend on colour to be understood.
 */
export const ERROR_TEXT =
  'flex items-start gap-1.5 text-xs font-semibold leading-snug text-[var(--w-accent-ink)]'

/** A text input, select or anything that behaves like one. */
export const INPUT = cn(
  'world-focus block w-full min-h-[2.75rem] rounded-md px-3 py-2',
  'border border-border bg-background/80',
  'text-sm text-foreground placeholder:text-muted-foreground',
  'outline-none transition-colors duration-150',
  'hover:border-[#FF6600]/40 focus:border-[#FF6600]/60',
  'motion-reduce:transition-none',
)

/** Same, for a control currently reporting an error. */
export const INPUT_INVALID = 'border-[#FB651E] bg-[#FB651E]/[0.05]'

/** Multi-line variant — same skin, taller, no resize handle. */
export const TEXTAREA = cn(INPUT, 'resize-none leading-snug')

/**
 * A clickable surface that is not one of the ../ui.tsx primitives: the scope
 * rows in the amount step, the step pills, city results. Gives the same signals
 * every clickable in the app owes the visitor — pointer, hover, focus ring.
 */
export const PRESSABLE = cn(
  'world-focus cursor-pointer select-none transition-[background-color,border-color,color]',
  'duration-150 ease-out motion-reduce:transition-none',
)

/**
 * Gold · silver · bronze. Identical to the `MEDALS` array in
 * FounderLeaderboardPage — the two podiums have to wear the same metal or the
 * "same product" illusion breaks on the one screen that compares them.
 */
export const MEDALS = ['#FFC93C', '#C7CCD1', '#E08A4B'] as const

export const WORLD_OVERLAY_SURFACE_CLASS =
  'rounded-lg border border-border/80 bg-card/95 backdrop-blur-md ' +
  'dark:border-white/10 dark:bg-card/95'

/** …plus the one height and the one padding every floating pill shares. */
export const WORLD_OVERLAY_PILL = cn(
  WORLD_OVERLAY_SURFACE_CLASS,
  'flex min-h-[2.25rem] items-center gap-2 px-3 py-0',
)

export type WorldButtonVariant = 'primary' | 'secondary' | 'ghost'
export type WorldButtonSize = 'lg' | 'md' | 'sm'

const BUTTON_BASE =
  'inline-flex items-center justify-center gap-2 rounded-md border font-sans font-semibold ' +
  'text-center [text-wrap:balance] min-w-0 cursor-pointer select-none ' +
  'transition-colors duration-150 motion-reduce:transition-none ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6600] ' +
  'focus-visible:ring-offset-2 focus-visible:ring-offset-background ' +
  'disabled:cursor-not-allowed disabled:opacity-40 aria-disabled:cursor-not-allowed aria-disabled:opacity-40'

const BUTTON_VARIANT: Record<WorldButtonVariant, string> = {
  primary: 'border-[#ff6600] bg-[#ff6600] text-black hover:bg-[#ff8030] hover:border-[#ff8030]',
  secondary:
    'border-border bg-background/60 text-foreground hover:border-[#FF6600]/40 hover:text-[var(--w-accent-ink)]',
  ghost:
    'border-transparent bg-transparent text-muted-foreground hover:text-[var(--w-accent-ink)] hover:bg-[#FF6600]/[0.06]',
}

const BUTTON_SIZE: Record<WorldButtonSize, string> = {
  lg: 'min-h-[2.75rem] px-4 py-2 text-sm',
  md: 'min-h-[2.5rem] px-3.5 py-2 text-xs sm:text-sm',
  sm: 'min-h-[2rem] px-3 py-1.5 text-xs',
}

/**
 * Class list for the button. Exported so anchors and <Link>s can look identical
 * to a real button without ui.tsx having to export non-component helpers.
 */
export function worldButtonClass(
  variant: WorldButtonVariant = 'primary',
  size: WorldButtonSize = 'md',
  options?: { block?: boolean; className?: string }
): string {
  return cn(
    BUTTON_BASE,
    BUTTON_VARIANT[variant],
    BUTTON_SIZE[size],
    options?.block && 'flex w-full',
    options?.className
  )
}

/**
 * Class list for a money figure, so <CountUp> (which owns its own element) can
 * render one that is byte-identical to <Money>.
 */
export function moneyClass(score: boolean | 'xl' = false, className?: string): string {
  return cn(
    'font-mono font-bold tabular-nums',
    score && 'text-[color:var(--w-accent-ink)]',
    score === true && 'text-sm sm:text-base',
    score === 'xl' && 'block text-4xl font-black tracking-tight sm:text-5xl',
    className
  )
}

export { formatDollars }
