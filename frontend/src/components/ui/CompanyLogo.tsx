import { useState } from 'react';

function domainOf(website?: string | null): string | null {
  if (!website) return null;
  try {
    return new URL(website.startsWith('http') ? website : `https://${website}`).hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

/**
 * Company logo with a safe fallback. Tries the stored logo, then the company
 * website's own icon at 128px (stored logo URLs go stale when YC rotates them;
 * icons under 48px, like the generic globe for unknown sites, count as missing), then a
 * clean letter-avatar, or nothing at all with hideWhenMissing. Never shows a
 * browser "broken image" icon.
 */
export function CompanyLogo({
  src,
  name,
  website,
  hideWhenMissing = false,
  className = 'w-10 h-10',
  rounded = 'rounded',
  letterClass = 'text-sm',
}: {
  src?: string | null;
  name: string;
  website?: string | null;
  hideWhenMissing?: boolean;
  className?: string;
  rounded?: string;
  letterClass?: string;
}) {
  const domain = domainOf(website);
  const candidates = [
    src && !src.includes('clearbit.com') ? src : null,
    domain ? `https://www.google.com/s2/favicons?domain=${domain}&sz=128` : null,
  ].filter((u): u is string => Boolean(u));
  const [failed, setFailed] = useState<string[]>([]);
  const current = candidates.find((u) => !failed.includes(u));

  if (!current) {
    if (hideWhenMissing) return null;
    return (
      <div
        className={`${className} ${rounded} bg-[#FB651E]/20 flex items-center justify-center flex-shrink-0`}
        aria-hidden="true"
      >
        <span className={`font-bold text-[#FB651E] ${letterClass}`}>
          {(name || '?').charAt(0).toUpperCase()}
        </span>
      </div>
    );
  }

  return (
    <img
      key={current}
      src={current}
      alt={name}
      loading="lazy"
      onError={() => setFailed((prev) => [...prev, current])}
      onLoad={(e) => {
        if (current.includes('google.com/s2/favicons') && e.currentTarget.naturalWidth < 48) setFailed((prev) => [...prev, current]);
      }}
      className={`${className} ${rounded} object-contain flex-shrink-0 bg-white p-0.5 ring-1 ring-border/60`}
    />
  );
}
