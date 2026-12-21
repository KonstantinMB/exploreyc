/**
 * "#1 Product of the Day" credential with the real Product Hunt mark.
 * One component so the homepage, MCP page, Terminal and footer stay identical.
 */
export const PRODUCT_HUNT_URL = 'https://www.producthunt.com/products/yc-company-explorer'

export function ProductHuntBadge({
  compact = false,
  className = '',
}: {
  compact?: boolean
  className?: string
}) {
  if (compact) {
    return (
      <a
        href={PRODUCT_HUNT_URL}
        target="_blank"
        rel="noopener noreferrer"
        title="#1 Product of the Day on Product Hunt"
        className={`inline-flex items-center gap-1.5 rounded-full border border-[#DA552F]/40 bg-background/60 py-0.5 pl-0.5 pr-2.5 text-xs font-medium text-foreground transition-shadow hover:shadow-[0_0_16px_rgba(218,85,47,0.22)] ${className}`}
      >
        <img src="/sources/producthunt.png" alt="" className="h-5 w-5 rounded-full" />
        #1 on Product Hunt
      </a>
    )
  }
  return (
    <a
      href={PRODUCT_HUNT_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex h-[54px] items-center gap-2.5 rounded-sm border border-[#DA552F]/40 bg-background/60 px-3 font-mono text-xs font-medium backdrop-blur transition-shadow duration-200 hover:shadow-[0_0_22px_rgba(218,85,47,0.2)] ${className}`}
    >
      <img src="/sources/producthunt.png" alt="Product Hunt" className="h-8 w-8 shrink-0 rounded-full" />
      <span className="flex flex-col leading-tight">
        <span className="text-[13px] font-semibold text-foreground">#1 Product of the Day</span>
        <span className="text-[10px] text-muted-foreground">Product Hunt</span>
      </span>
    </a>
  )
}
