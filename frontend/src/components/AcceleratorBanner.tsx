import { useMemo } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { getActiveAcceleratorPromos } from '../lib/accelerators'

interface AcceleratorBannerProps {
  compact?: boolean
  className?: string
}

export function AcceleratorBanner({ compact = false, className = '' }: AcceleratorBannerProps) {
  const programs = useMemo(() => getActiveAcceleratorPromos(), [])
  const visible = compact ? programs.slice(0, 3) : programs

  return (
    <section
      aria-label="Active startup accelerators"
      className={`rounded-xl border border-border bg-card p-4 sm:p-5 font-sans ${className}`}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold tracking-tight text-foreground sm:text-base">
            Open accelerator applications
          </h2>
          <span className="rounded border border-border bg-muted/50 px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
            Auto-updated
          </span>
        </div>
        <span className="font-mono text-xs text-muted-foreground tabular-nums">
          YC · 20VC · a16z · Techstars
        </span>
      </div>

      <div className={compact ? 'grid gap-3 md:grid-cols-3' : 'grid gap-3 sm:grid-cols-2 lg:grid-cols-4'}>
        {visible.map((program, idx) => (
          <a
            key={program.id}
            href={program.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex flex-col justify-between gap-3 rounded-lg border border-border bg-background/60 p-3.5 transition-colors hover:border-[#ff6600]/50 hover:bg-muted/30"
          >
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {program.logoSrc ? (
                    <img
                      src={program.logoSrc}
                      alt={program.name}
                      className="h-6 w-6 shrink-0 rounded"
                    />
                  ) : (
                    <span className="inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded border border-border bg-muted px-1.5 font-mono text-[10px] font-semibold text-foreground">
                      {program.badgeText}
                    </span>
                  )}
                  <span className="truncate text-sm font-semibold text-foreground">
                    {program.name}
                  </span>
                </div>
                <ArrowUpRight
                  size={14}
                  className="shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--w-accent-ink)]"
                />
              </div>

              <p className="text-xs leading-relaxed text-muted-foreground">
                {program.summary}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2.5">
              <span className="font-mono text-[11px] font-medium text-foreground tabular-nums">
                {program.terms}
              </span>
              <span
                className={
                  idx === 0
                    ? 'rounded bg-[#ff6600] px-2 py-0.5 font-mono text-[11px] font-semibold text-black'
                    : 'font-mono text-[11px] text-[var(--w-accent-ink)] tabular-nums'
                }
              >
                {program.statusLabel}
              </span>
            </div>
          </a>
        ))}
      </div>
    </section>
  )
}
