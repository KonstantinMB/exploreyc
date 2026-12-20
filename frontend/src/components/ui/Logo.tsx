/** The site icon and the in-app mark use the same local artwork. */
export function Logo({ size = 36, className = '' }: { size?: number; className?: string }) {
  return <img src="/favicon.svg" alt="" width={size} height={size} className={`shrink-0 ${className}`} />
}

export function Brand({
  size = 32,
  subtitle = null,
  showText = true,
  className = '',
}: {
  size?: number
  subtitle?: string | null
  showText?: boolean
  className?: string
}) {
  return (
    <div className={`flex items-center gap-2 min-w-0 ${className}`}>
      <Logo size={size} />
      {showText && (
        <div className="min-w-0">
          <div className="font-sans text-[19px] font-bold leading-tight tracking-[-0.045em]">ExploreYC</div>
          {subtitle && <div className="font-mono text-xs text-muted-foreground truncate">{subtitle}</div>}
        </div>
      )}
    </div>
  )
}
